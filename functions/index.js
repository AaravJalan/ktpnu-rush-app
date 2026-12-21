const { onCall, HttpsError } = require("firebase-functions/v2/https");
const {
  beforeUserCreated,
  HttpsError: IdentityHttpsError,
} = require("firebase-functions/v2/identity");
const { defineString, defineSecret } = require("firebase-functions/params");
const admin = require("firebase-admin");
const { JWT } = require("google-auth-library");
const nodemailer = require("nodemailer");
const { withLock } = require("./reservation-lock");

admin.initializeApp({
  databaseURL: "https://rush-ktp-903f6-default-rtdb.firebaseio.com/",
});

const sheetsCredentials = defineSecret("SHEETS_CREDENTIALS");
const isEmulator = process.env.FUNCTIONS_EMULATOR === "true";
const sheetsOptions = { secrets: isEmulator ? [] : [sheetsCredentials] };
const gdocIdCc = defineString("GDOC_ID_CC");
const gdocIdSocial = defineString("GDOC_ID_SOCIAL");
const gdocIdGi = defineString("GDOC_ID_GI");
const gdocIdIndiv = defineString("GDOC_ID_INDIV");
const sendinblueUser = defineString("SENDINBLUE_USER");
const sendinbluePassword = defineSecret("SENDINBLUE_PASSWORD");

const GI_SIGNUP_START_COL = 2;
const GI_CAPACITY_PER_ROW = 25;
const GI_SIGNUP_END_COL = GI_SIGNUP_START_COL + GI_CAPACITY_PER_ROW - 1;
const rush_users = admin.database().ref("rush_users");

const rush_bookings = admin.database().ref("rush_bookings");
const booked = async (uid, event) => (await rush_bookings.child(event).child(uid).get()).exists();
const book = (uid, event, booking) => rush_bookings.child(event).child(uid).set(booking);

function parseInterviewer(text) {
  const name = String(text).split(/[,(]/)[0].trim();
  const d = String(text).replace(/\D/g, "");
  const phone = d.length === 10 ? `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}` : null;
  return { name, phone };
}

let cachedAuth = null;

function getAuthClient() {
  if (!cachedAuth) {
    // The local key is deliberately excluded from the deployment archive.
    const creds = isEmulator
      ? require("./creds.json")
      : JSON.parse(sheetsCredentials.value());
    cachedAuth = new JWT({
      email: creds.client_email,
      key: creds.private_key,
      scopes: ["https://www.googleapis.com/auth/spreadsheets"],
    });
  }
  return cachedAuth;
}

function colToA1(col) {
  let s = "";
  for (let c = col + 1; c > 0; c = Math.floor((c - 1) / 26)) {
    s = String.fromCharCode(65 + ((c - 1) % 26)) + s;
  }
  return s;
}

async function sheetsGetValues(docIdParam, range) {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${docIdParam.value()}/values/${encodeURIComponent(range)}`;
  const res = await getAuthClient().request({ url });
  return res.data.values || [];
}

async function sheetsGetGrid(docIdParam, range) {
  const fields = "sheets.data.rowData.values(formattedValue,effectiveFormat.backgroundColor)";
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${docIdParam.value()}?ranges=${encodeURIComponent(range)}&includeGridData=true&fields=${encodeURIComponent(fields)}`;
  const res = await getAuthClient().request({ url });
  return res.data.sheets?.[0]?.data?.[0]?.rowData || [];
}

async function sheetsUpdateValues(docIdParam, updates) {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${docIdParam.value()}/values:batchUpdate`;
  await getAuthClient().request({
    url,
    method: "POST",
    data: { valueInputOption: "RAW", data: updates },
  });
}

function getTransporter() {
  return nodemailer.createTransport({
    host: "smtp-relay.sendinblue.com",
    port: 587,
    requireTLS: true,
    pool: true,
    maxConnections: 1,
    maxRequeues: 0, // A lost SMTP acknowledgement must not cause a duplicate send.
    auth: {
      user: sendinblueUser.value(),
      pass: sendinbluePassword.value(),
    },
  });
}

const reservationOptions = { ...sheetsOptions, timeoutSeconds: 60 };
const eventStages = { coffee_chats: 2, social_nights: 3, group_interviews: 3, indiv_interviews: 4 };

function isNorthwesternGoogle(email, verified, provider) {
  return verified === true && provider === "google.com" &&
    typeof email === "string" && /^[a-z0-9._%+-]+@(u\.)?northwestern\.edu$/i.test(email);
}

function requireLogin(auth) {
  if (!auth?.uid) throw new HttpsError("unauthenticated", "Please sign in.");
  const token = auth.token;
  if (!isNorthwesternGoogle(token?.email, token?.email_verified, token?.firebase?.sign_in_provider)) {
    throw new HttpsError("permission-denied", "Use your verified Northwestern Google account.");
  }
}

async function requireApplicant(auth, event) {
  requireLogin(auth);
  const profile = (await rush_users.child(auth.uid).get()).val();
  if (profile?.completed_application !== true || profile.stage !== eventStages[event] ||
      profile.dropped || profile.pending_drop || profile.admin || profile.readonly ||
      typeof profile.fullName !== "string" || !profile.fullName.trim()) {
    throw new HttpsError("permission-denied", "You are not eligible for this event.");
  }
  return profile;
}

function groupEvent(type) {
  if (type === "social") return "social_nights";
  if (type === "group") return "group_interviews";
  throw new HttpsError("invalid-argument", "Choose a social or group event.");
}

function contact(name, phone) {
  if (typeof phone !== "string" || !/^[0-9]{10}$/.test(phone)) {
    throw new HttpsError("invalid-argument", "Enter exactly 10 digits for your phone number.");
  }
  return name + " (" + phone + ")";
}

async function reserveSlot(auth, event, row, docId, prepare) {
  requireLogin(auth);
  const { uid } = auth;
  const locks = admin.database().ref(`rush_slot_locks/${event}`);
  const deadline = Date.now() + reservationOptions.timeoutSeconds * 1000;

  // One booking per applicant, even when two tabs select different rows.
  return withLock(locks.child("users").child(uid), 0, async () => {
    if (await booked(uid, event)) return false;

    // Read the sheet only after claiming the row. Multi-seat rows share both
    // the choice of the next free column and (for group events) the counter.
    const waitMs = event === "indiv_interviews" ? 0 : 10_000;
    return withLock(locks.child(`rows/${row}`), waitMs, async () => {
      // Recheck after waiting for the row. Eligibility can change during deliberations.
      const profile = await requireApplicant(auth, event);
      const slot = await prepare(profile);
      if (!slot) return false;
      if (Date.now() >= deadline) {
        throw new HttpsError("deadline-exceeded", "Reservation timed out. Please try again.");
      }
      try {
        await sheetsUpdateValues(docId, slot.updates);
      } catch (error) {
        if (error instanceof HttpsError) throw error;
        console.error("Signup write failed", event, row, error.message);
        throw new HttpsError("unavailable", "Could not save your signup. Please try again.");
      }
      if (!slot.booking) return false; // Only repaired a full row's count.
      try {
        try {
          await book(uid, event, slot.booking);
        } catch {
          await book(uid, event, slot.booking);
        }
      } catch (error) {
        console.error("Booking write failed; rolling back sheet", event, row, error.message);
        if (slot.rollback?.length) {
          try {
            await sheetsUpdateValues(docId, slot.rollback);
          } catch (rollbackError) {
            console.error("Sheet rollback failed", event, row, rollbackError.message);
          }
        }
        throw new HttpsError("unavailable", "Could not save your signup. Please try again.");
      }
      return true;
    });
  });
}

exports.reserveCCTime = onCall(reservationOptions, async ({ data, auth }) => {
  const i = data?.i;
  if (!Number.isInteger(i) || i < 5 || i >= 30) return false;
  return reserveSlot(auth, "coffee_chats", i, gdocIdCc, async (profile) => {
    const signup = contact(profile.fullName, data.phone);
    const rows = await sheetsGetValues(gdocIdCc, "A6:I30");
    const row = rows[i - 5];
    if (!row?.[0] || !row[4]) return false;
    const col = [5, 6, 7].find((j) => !row[j]);
    if (col === undefined) return false;
    const seatRange = `${colToA1(col)}${i + 1}`;
    return {
      updates: [{
        range: seatRange,
        values: [[signup]],
      }],
      rollback: [{
        range: seatRange,
        values: [[""]],
      }],
      booking: { time: row[0], location: row[4], row: i },
    };
  });
});

exports.reserveGITime = onCall(reservationOptions, async ({ data, auth }) => {
  if (data?.i !== 1 && data?.i !== 2) return false;
  const event = groupEvent(data.type);
  const docId = data.type === "social" ? gdocIdSocial : gdocIdGi;
  return reserveSlot(auth, event, data.i, docId, async (profile) => {
    const rows = await sheetsGetValues(docId, "A2:AA3");
    const row = rows[data.i - 1];
    if (!row?.[0]) return false;
    const count = Math.max(0, parseInt(row[1], 10) || 0);
    const countRange = `B${data.i + 1}`;
    if (count >= GI_CAPACITY_PER_ROW) return false;

    let col = GI_SIGNUP_START_COL + count;
    if (row[col]) {
      col = GI_SIGNUP_START_COL;
      while (col <= GI_SIGNUP_END_COL && row[col]) col++;
    }
    if (col > GI_SIGNUP_END_COL) {
      return { updates: [{ range: countRange, values: [[GI_CAPACITY_PER_ROW]] }] };
    }
    const occupied = row.slice(GI_SIGNUP_START_COL, GI_SIGNUP_END_COL + 1).filter(Boolean).length;
    const seatRange = `${colToA1(col)}${data.i + 1}`;
    return {
      updates: [
        { range: seatRange, values: [[profile.fullName]] },
        { range: countRange, values: [[Math.max(count, occupied) + 1]] },
      ],
      rollback: [
        { range: seatRange, values: [[""]] },
        { range: countRange, values: [[row[1] ?? ""]] },
      ],
      booking: { time: row[0], location: await getGIRoom(data.type) },
    };
  });
});

exports.getCCTimes = onCall(sheetsOptions, async (request) => {
  await requireApplicant(request.auth, "coffee_chats");
  const times = [];
  try {
    const rows = await sheetsGetValues(gdocIdCc, "A6:H30");

    for (let i = 5; i < 30; i += 1) {
      const row = rows[i - 5] || [];
      const timeValue = row[0];
      const locationValue = row[4];

      // A valid coffee chat slot needs a time and location; interviewer names are optional.
      if (!timeValue || !locationValue) {
        continue;
      }

      let has_spot = false;
      for (let j = 5; j < 8; j++) {
        if (!row[j]) {
          has_spot = true;
          break;
        }
      }
      if (!has_spot) {
        continue;
      }

      times.push({
        time: timeValue,
        location: locationValue,
        date: "January 12th",
        i: i,
        j: 0,
      });
    }
    return times;
  } catch (e) {
    console.log("getCCTimes failed:", e && e.message ? e.message : e);
    throw new HttpsError(
      "failed-precondition",
      "Unable to read coffee chat times from Google Sheets. Check that the configured sheet is shared with the service account."
    );
  }
});

const isBlue = (cell) => {
  const c = cell.effectiveFormat?.backgroundColor ?? {};
  return (c.blue ?? 0) - (c.red ?? 0) > 0.1;
};

const INDIV_FIRST_ROW = 19;
const INDIV_LAST_ROW = 62;

async function loadIndivGrid() {
  return sheetsGetGrid(gdocIdIndiv, `A${INDIV_FIRST_ROW}:D${INDIV_LAST_ROW}`);
}

function indivSlots(rowData, user) {
  const slots = [];
  let location = null;

  for (let i = INDIV_FIRST_ROW - 1; i < INDIV_LAST_ROW; i += 1) {
    const cells = rowData[i - (INDIV_FIRST_ROW - 1)]?.values || [];
    const label = String(cells[0]?.formattedValue ?? "").trim();
    if (!label) continue;

    if (label.includes("/")) {
      const fridayMatch = label.match(/^Friday\s*\/\s*(.+)$/i);
      location = fridayMatch ? fridayMatch[1].trim() : null;
      continue;
    }

    if (!location || !/\d/.test(label)) continue;

    const j = 1;
    if (cells[j]?.formattedValue) continue;
    // Unstaffed slots are open to everyone. Match CS applicants once interviewers are assigned.
    const interviewers = [cells[2], cells[3]].filter((c) => c?.formattedValue?.trim());
    if (user.cs && interviewers.length && !interviewers.some(isBlue)) continue;

    slots.push({ time: label, location, i, j });
  }

  return slots;
}

exports.reserveIndivTime = onCall(reservationOptions, async ({ data, auth }) => {
  const i = data?.i;
  if (!Number.isInteger(i) || i < INDIV_FIRST_ROW - 1 || i >= INDIV_LAST_ROW || data.j !== 1) {
    return false;
  }
  return reserveSlot(auth, "indiv_interviews", i, gdocIdIndiv, async (user) => {
    const signup = contact(user.fullName, data.phone);
    const majors = typeof user.major === "string"
      ? user.major.split(",").map((major) => major.trim()).filter(Boolean).join(", ")
      : "";
    const rowData = await loadIndivGrid();
    const slot = indivSlots(rowData, user).find((s) => s.i === i && s.j === data.j);
    if (!slot) return false;
    const seatRange = `${colToA1(slot.j)}${i + 1}`;
    return {
      updates: [{
        range: seatRange,
        values: [[majors ? `${signup} - ${majors}` : signup]],
      }],
      rollback: [{
        range: seatRange,
        values: [[""]],
      }],
      booking: { time: slot.time, location: slot.location, row: i, col: slot.j },
    };
  });
});

exports.getIndivTimes = onCall(sheetsOptions, async (request) => {
  const user = await requireApplicant(request.auth, "indiv_interviews");
  return indivSlots(await loadIndivGrid(), user);
});

exports.getInterviewers = onCall(sheetsOptions, async (request) => {
  const { data, auth } = request;
  if (data?.event !== "coffee_chats" && data?.event !== "indiv_interviews") {
    throw new HttpsError("invalid-argument", "Invalid interview event.");
  }
  await requireApplicant(auth, data.event);
  const booking = (await rush_bookings.child(data.event).child(auth.uid).get()).val();
  if (!booking) return [];
  let values;
  if (data.event === "coffee_chats") {
    const rows = await sheetsGetValues(gdocIdCc, "A1:I30");
    const row = rows[booking.row] || [];
    values = [2, 3].map((j) => row[j]);
  } else if (data.event === "indiv_interviews") {
    const rowData = await loadIndivGrid();
    const cells = rowData[booking.row - (INDIV_FIRST_ROW - 1)]?.values || [];
    values = [1, 2].map((d) => cells[booking.col + d]?.formattedValue);
  } else return [];
  return values.filter(Boolean).map((v) => parseInterviewer(v));
});

async function getGIRoom(type) {
  const key = type === "social" ? "socialNight" : "groupInterviews";
  const fallback = type === "social" ? "Tech F281" : "Tech M345";
  const snap = await admin.database().ref(`rush_config/rooms/${key}`).get();
  return snap.val() || fallback;
}

exports.getGITimes = onCall(sheetsOptions, async (request) => {
  const { data } = request;
  await requireApplicant(request.auth, groupEvent(data?.type));
  const times = [];
  const location = await getGIRoom(data.type);
  const rows = await sheetsGetValues(data.type === "social" ? gdocIdSocial : gdocIdGi, "A2:B3");
  for (let i = 1; i < 3; i += 1) {
    const row = rows[i - 1] || [];
    const signupCount = parseInt(row[1], 10);
    const normalizedSignupCount =
      isNaN(signupCount) || signupCount < 0 ? 0 : signupCount;
    if (row[0] && normalizedSignupCount < GI_CAPACITY_PER_ROW) {
      times.push({
        time: row[0],
        i: i,
        j: -1,
        location,
      });
    }
  }
  return times;
});

exports.beforeAcc = beforeUserCreated(async (event) => {
  const user = event.data;
  if (isNorthwesternGoogle(user?.email, user?.emailVerified, event.additionalUserInfo?.providerId)) {
    await rush_users
      .child(user.uid)
      .set({ email: user.email, completed_application: false });
    return;
  }
  throw new IdentityHttpsError(
    "permission-denied",
    "Use your verified Northwestern Google account."
  );
});

function resultMessage(user, email, contactEmail) {
  return {
    from: "KTP Northwestern <rush@ktpnu.com>",
    replyTo: contactEmail,
    to: email,
    subject: "KTP Application Update",
    html:
      '<!DOCTYPE html><html>  <head>    <meta name="viewport" content="width=device-width, initial-scale=1.0">    <meta http-equiv="Content-Type" content="text/html; charset=UTF-8">    <title>KTP Application Update</title>    <style>@media only screen and (max-width: 620px) {  table.body h1 {    font-size: 28px !important;    margin-bottom: 10px !important;  }  table.body p,table.body ul,table.body ol,table.body td,table.body span,table.body a {    font-size: 16px !important;  }  table.body .wrapper,table.body .article {    padding: 10px !important;  }  table.body .content {    padding: 0 !important;  }  table.body .container {    padding: 0 !important;    width: 100% !important;  }  table.body .main {    border-left-width: 0 !important;    border-radius: 0 !important;    border-right-width: 0 !important;  }  table.body .btn table {    width: 100% !important;  }  table.body .btn a {    width: 100% !important;  }  table.body .img-responsive {    height: auto !important;    max-width: 100% !important;    width: auto !important;  }}@media all {  .ExternalClass {    width: 100%;  }  .ExternalClass,.ExternalClass p,.ExternalClass span,.ExternalClass font,.ExternalClass td,.ExternalClass div {    line-height: 100%;  }  .apple-link a {    color: inherit !important;    font-family: inherit !important;    font-size: inherit !important;    font-weight: inherit !important;    line-height: inherit !important;    text-decoration: none !important;  }  #MessageViewBody a {    color: inherit;    text-decoration: none;    font-size: inherit;    font-family: inherit;    font-weight: inherit;    line-height: inherit;  }  .btn-primary table td:hover {    background-color: #34495e !important;  }  .btn-primary a:hover {    background-color: #34495e !important;    border-color: #34495e !important;  }}</style>  </head>  <body style="background-color: #f6f6f6; font-family: sans-serif; -webkit-font-smoothing: antialiased; font-size: 14px; line-height: 1.4; margin: 0; padding: 0; -ms-text-size-adjust: 100%; -webkit-text-size-adjust: 100%;">    <span class="preheader" style="color: transparent; display: none; height: 0; max-height: 0; max-width: 0; opacity: 0; overflow: hidden; mso-hide: all; visibility: hidden; width: 0;">View your application status.</span>    <table role="presentation" border="0" cellpadding="0" cellspacing="0" class="body" style="border-collapse: separate; mso-table-lspace: 0pt; mso-table-rspace: 0pt; background-color: #f6f6f6; width: 100%;" width="100%" bgcolor="#f6f6f6">      <tr>        <td style="font-family: sans-serif; font-size: 14px; vertical-align: top;" valign="top">&nbsp;</td>        <td class="container" style="font-family: sans-serif; font-size: 14px; vertical-align: top; display: block; max-width: 580px; padding: 10px; width: 580px; margin: 0 auto;" width="580" valign="top">          <div class="content" style="box-sizing: border-box; display: block; margin: 0 auto; max-width: 580px; padding: 10px;">            <!-- START CENTERED WHITE CONTAINER -->            <table role="presentation" class="main" style="border-collapse: separate; mso-table-lspace: 0pt; mso-table-rspace: 0pt; background: #ffffff; border-radius: 3px; width: 100%;" width="100%">              <!-- START MAIN CONTENT AREA -->              <tr>                <td class="wrapper" style="font-family: sans-serif; font-size: 14px; vertical-align: top; box-sizing: border-box; padding: 20px;" valign="top">                  <table role="presentation" border="0" cellpadding="0" cellspacing="0" style="border-collapse: separate; mso-table-lspace: 0pt; mso-table-rspace: 0pt; width: 100%;" width="100%">                    <tr>                      <td style="font-family: sans-serif; font-size: 14px; vertical-align: top;" valign="top">                        <p style="font-family: sans-serif; font-size: 14px; font-weight: normal; margin: 0; margin-bottom: 15px;">Hello ' +
      String(user.fullName).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;") +
      ',</p>                        <p style="font-family: sans-serif; font-size: 14px; font-weight: normal; margin: 0; margin-bottom: 15px;">Please visit the rush portal to view the status of your rush application.</p>                        <table role="presentation" border="0" cellpadding="0" cellspacing="0" class="btn btn-primary" style="border-collapse: separate; mso-table-lspace: 0pt; mso-table-rspace: 0pt; box-sizing: border-box; width: 100%;" width="100%">                          <tbody>                            <tr>                              <td align="left" style="font-family: sans-serif; font-size: 14px; vertical-align: top; padding-bottom: 15px;" valign="top">                                <table role="presentation" border="0" cellpadding="0" cellspacing="0" style="border-collapse: separate; mso-table-lspace: 0pt; mso-table-rspace: 0pt; width: auto;">                                  <tbody>                                    <tr>                                      <td style="font-family: sans-serif; font-size: 14px; vertical-align: top; border-radius: 5px; text-align: center; background-color: #3498db;" valign="top" align="center" bgcolor="#3498db"> <a href="https://rush.ktpnu.com" target="_blank" style="border: solid 1px #3498db; border-radius: 5px; box-sizing: border-box; cursor: pointer; display: inline-block; font-size: 14px; font-weight: bold; margin: 0; padding: 12px 25px; text-decoration: none; text-transform: capitalize; background-color: #3498db; border-color: #3498db; color: #ffffff;">Rush Portal</a> </td>                                    </tr>                                  </tbody>                                </table>                              </td>                            </tr>                          </tbody>                        </table>                        <p style="font-family: sans-serif; font-size: 14px; font-weight: normal; margin: 0; margin-bottom: 15px;">Please contact ' + contactEmail + ' if you have any further questions.</p><br>                        <p style="font-family: sans-serif; font-size: 14px; font-weight: normal; margin: 0; margin-bottom: 15px;">Sincerely,<br>KTP Rush Team</p>                      </td>                    </tr></table></td></tr></table></div></td></tr></table></body></html>',
  };
}

const roundStages = new Map([
  ["networking", 2], ["coffee", 3], ["social_group", 4], ["indivs", 5],
]);

function recipientEmail(uid, user, nextStage) {
  if (!user?.fullName || user.completed_application !== true || user.admin || user.readonly ||
      user.mock || uid.startsWith("fake_") || uid.startsWith("qa-") ||
      typeof user.email !== "string") return null;
  const email = user.email.trim().toLowerCase();
  if (!/^[a-z0-9._%+-]+@(u\.)?northwestern\.edu$/.test(email)) return null;
  // A later round can change statusRound. Only the frozen roster identifies this
  // publication. The stage check additionally rejects earlier drops and drafts.
  const stage = user.stage ?? 0;
  const droppedHere = user.dropped && (stage === nextStage - 1 || (nextStage === 2 && stage === 0));
  return stage >= nextStage || droppedHere ? email : null;
}

exports.publishResults = onCall(
  { secrets: [sendinbluePassword], timeoutSeconds: 540 },
  async (request) => {
    const { auth } = request;
    requireLogin(auth);
    const callerSnap = await rush_users.child(auth.uid).get();
    const emailKey = String(auth.token?.email || "").trim().toLowerCase().replace(/\./g, ",");
    const adminEmailSnap = emailKey
      ? await admin.database().ref(`admin_emails/${emailKey}`).get()
      : null;
    if (callerSnap.val()?.admin !== true && adminEmailSnap?.val() !== true) {
      throw new HttpsError("permission-denied", "Admin access required.");
    }

    const roundId = request.data?.roundId;
    const nextStage = roundStages.get(roundId);
    if (!nextStage) throw new HttpsError("invalid-argument", "Select a valid results round.");
    const round = (await admin.database().ref(`delib_rounds/${roundId}`).get()).val();
    if (round?.published !== true || !Number.isSafeInteger(round.publishedAt) ||
        !round.participants || typeof round.participants !== "object") {
      throw new HttpsError("failed-precondition", "No published recipient list for this round.");
    }

    const counts = { sent: 0, alreadySent: 0, failed: 0, unconfirmed: 0 };
    if (isEmulator) return counts;
    const contactEmail =
      (await admin.database().ref("rush_config/contactEmail").get()).val() ||
      "ktpnorthwestern@gmail.com";
    const users = (await rush_users.get()).val() || {};
    const deliveries = admin.database().ref(`result_emails/${roundId}/${round.publishedAt}`);
    const transporter = getTransporter();
    const seen = new Set();
    try {
      for (const [uid, included] of Object.entries(round.participants)) {
        if (included !== true) continue;
        const user = users[uid];
        const email = recipientEmail(uid, user, nextStage);
        if (!email || seen.has(email)) continue;
        seen.add(email);

        // Claim per address and publication, including when two admins resume at once.
        const delivery = deliveries.child(email.replace(/\./g, ","));
        const claim = await delivery.transaction((state) =>
          state === null || state === "failed" ? "sending" : undefined
        );
        if (!claim.committed) {
          if (claim.snapshot.val() === "sent") counts.alreadySent++;
          else counts.unconfirmed++;
          continue;
        }

        let state;
        try {
          await transporter.sendMail(resultMessage(user, email, contactEmail));
          state = "sent";
          counts.sent++;
        } catch (error) {
          // SMTP may have accepted the email before the connection was lost.
          // Retry only explicit rejection or a failure before connecting.
          const rejected = error.responseCode >= 400 ||
            ["EAUTH", "EDNS"].includes(error.code);
          state = rejected ? "failed" : "unconfirmed";
          if (rejected) counts.failed++;
          else counts.unconfirmed++;
          console.error("Result email", roundId, uid, state);
        }
        // A failed status write leaves the claim in place for manual verification.
        await delivery.set(state);
      }
      if (counts.failed === 0 && counts.unconfirmed === 0) {
        try {
          await admin.database().ref(`delib_rounds/${roundId}/emailsComplete`).set(true);
        } catch (error) {
          console.error("Failed to mark emailsComplete", roundId, error.message);
        }
      }
      return counts;
    } finally {
      transporter.close();
    }
  }
);
