const { onCall, HttpsError } = require("firebase-functions/v2/https");
const {
  beforeUserCreated,
  HttpsError: IdentityHttpsError,
} = require("firebase-functions/v2/identity");
const { defineString, defineSecret } = require("firebase-functions/params");
const admin = require("firebase-admin");
const { GoogleSpreadsheet } = require("google-spreadsheet");
const { JWT } = require("google-auth-library");
const nodemailer = require("nodemailer");

let creds = null;
try {
  creds = require("./creds.json");
} catch {
  // creds.json is only needed for Google Sheets access when not provided by ADC.
}

const isCloudRuntime = !!process.env.K_SERVICE;
admin.initializeApp(
  isCloudRuntime || !creds
    ? {
        databaseURL: "https://rush-ktp-903f6-default-rtdb.firebaseio.com/",
      }
    : {
        credential: admin.credential.cert(creds),
        databaseURL: "https://rush-ktp-903f6-default-rtdb.firebaseio.com/",
      }
);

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

function getSpreadsheet(docIdParam) {
  if (!creds) {
    throw new HttpsError(
      "failed-precondition",
      "Missing functions/creds.json service account credentials."
    );
  }
  const serviceAccountAuth = new JWT({
    email: creds.client_email,
    key: creds.private_key,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });
  return new GoogleSpreadsheet(docIdParam.value(), serviceAccountAuth);
}

function getTransporter() {
  return nodemailer.createTransport({
    host: "smtp-relay.sendinblue.com",
    port: 587,
    auth: {
      user: sendinblueUser.value(),
      pass: sendinbluePassword.value(),
    },
  });
}

exports.reserveCCTime = onCall(async (request) => {
  const { data, auth } = request;
  if (!auth) {
    throw new HttpsError(
      "unauthenticated",
      "Authentication is required to reserve a coffee chat timeslot."
    );
  }

  try {
    const cc_signup_doc = getSpreadsheet(gdocIdCc);
    await cc_signup_doc.loadInfo();
    const sheet = cc_signup_doc.sheetsByIndex[0];
    await sheet.loadCells("A6:I30");
    const reserve_row = data.i;
    let reserve_col = 5;
    while (reserve_col < 8) {
      if (!sheet.getCell(reserve_row, reserve_col).value) {
        break;
      }
      reserve_col++;
    }
    if (reserve_col === 8) {
      console.log("No spots!");
      return false;
    } else {
      const interviewer1 = sheet.getCell(data.i, 2).value;
      const interviewer2 = sheet.getCell(data.i, 3).value;
      const interviewerNames = [interviewer1, interviewer2]
        .filter((name) => !!name)
        .join(" and ");
      const interviewerText = interviewerNames
        ? " with " + interviewerNames
        : "";

      sheet.getCell(reserve_row, reserve_col).value =
        data.name + " (" + data.phone + ")";
      await sheet.saveUpdatedCells();
      await rush_users.child(auth.uid).update({
        selected_cc_timeslot:
          "Your first meeting is" +
          interviewerText +
          " at " +
          sheet.getCell(data.i, 4).value +
          ". The timeslot is " +
          sheet.getCell(data.i, 0).value +
          " on January 12th.",
      });
      return true;
    }
  } catch (e) {
    console.log("reserveCCTime failed:", e && e.message ? e.message : e);
    throw new HttpsError(
      "failed-precondition",
      "Google Sheets rejected the signup write. Ensure the service account has Editor access and that signup columns are not protected."
    );
  }
});

exports.reserveGITime = onCall(async (request) => {
  const { data, auth } = request;
  const doc = getSpreadsheet(data.type === "social" ? gdocIdSocial : gdocIdGi);
  await doc.loadInfo();
  const sheet = doc.sheetsByIndex[0];
  await sheet.loadCells("A2:AA3");
  let numTimeSignups = parseInt(sheet.getCell(data.i, 1).value, 10);
  if (isNaN(numTimeSignups) || numTimeSignups < 0) {
    numTimeSignups = 0;
  }
  let reserveCol = numTimeSignups + GI_SIGNUP_START_COL;
  console.log(
    "Attempting to reserve row " + data.i + " and column " + reserveCol
  );
  if (numTimeSignups >= GI_CAPACITY_PER_ROW) {
    console.log("Can't reserve time! Row is full.");
    sheet.getCell(data.i, 1).value = GI_CAPACITY_PER_ROW;
    await sheet.saveUpdatedCells();
    return false;
  }
  if (sheet.getCell(data.i, reserveCol).value) {
    console.log(
      "Time already reserved by " + sheet.getCell(data.i, reserveCol).value
    );
    reserveCol = 0;
    numTimeSignups = 0;
    for (let j = GI_SIGNUP_START_COL; j <= GI_SIGNUP_END_COL; j++) {
      if (!sheet.getCell(data.i, j).value) {
        reserveCol = j;
        break;
      } else {
        numTimeSignups++;
      }
    }
    if (!reserveCol) {
      console.log("Can't reserve time!");
      sheet.getCell(data.i, 1).value = GI_CAPACITY_PER_ROW;
      await sheet.saveUpdatedCells();
      return false;
    }
  } else {
    console.log("Time not reserved yet, proceeding to reserve it!");
  }
  sheet.getCell(data.i, reserveCol).value = data.name;
  sheet.getCell(data.i, 1).value = numTimeSignups + 1;
  await sheet.saveUpdatedCells();
  if (data.type === "group") {
    await rush_users.child(auth.uid).update({
      selected_gi_timeslot:
        "Your group interview timeslot is at Tech M345 from " +
        sheet.getCell(data.i, 0).value +
        " on Thursday, January 14th.",
    });
  } else {
    await rush_users.child(auth.uid).update({
      selected_social_timeslot:
        "Your social night timeslot is at Tech F281 from " +
        sheet.getCell(data.i, 0).value +
        " on Wednesday, January 13th.",
    });
  }
  return true;
});

exports.getCCTimes = onCall(async (request) => {
  const { auth } = request;
  if (!auth) {
    throw new HttpsError(
      "unauthenticated",
      "Authentication is required to fetch coffee chat times."
    );
  }

  const times = [];
  try {
    const cc_signup_doc = getSpreadsheet(gdocIdCc);
    await cc_signup_doc.loadInfo();
    const sheet = cc_signup_doc.sheetsByIndex[0];
    await sheet.loadCells("A6:H30");

    for (let i = 5; i < 30; i += 1) {
      const timeValue = sheet.getCell(i, 0).value;
      const locationValue = sheet.getCell(i, 4).value;

      // A valid coffee chat slot needs a time and location; interviewer names are optional.
      if (!timeValue || !locationValue) {
        continue;
      }

      let has_spot = false;
      for (let j = 5; j < 8; j++) {
        if (!sheet.getCell(i, j).value) {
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

exports.reserveIndivTime = onCall(async (request) => {
  const { data, auth } = request;
  const indiv_signup_doc = getSpreadsheet(gdocIdIndiv);
  await indiv_signup_doc.loadInfo();
  const sheet = indiv_signup_doc.sheetsByIndex[0];
  await sheet.loadCells("A3:R13");
  const toReserve = sheet.getCell(data.i, data.j);
  if (toReserve.value) {
    console.log("Time already reserved!");
    return false;
  } else {
    toReserve.value = data.name + " (" + data.phone + ")";
    await sheet.saveUpdatedCells();
    await rush_users.child(auth.uid).update({
      selected_indiv_timeslot:
        "Your interview is at " +
        sheet.getCell(data.i, data.j + 3).value +
        " on " +
        sheet.getCell(data.i, 0).value +
        ".",
    });
    return true;
  }
});

exports.getIndivTimes = onCall(async (request) => {
  const { data } = request;
  const csInterviewers = {
    "Samar Saleem 516-669-4433": null,
    "Steve Ewald 781-800-4140": null,
    "Rohan Badani 617-909-8536": null,
    "Nicole Liu 408-768-9300": null,
    "John Hileman 618-975-6183": null,
    "Caroline Guerra 239-300-3076": null,
    "Caleb Weldon 617-416-3646": null,
    "Alexis Robles 781-666-9422": null,
    "Eagan Notokusumo 331-304-8434": null,
    "Dhruv Saoji 408-455-0336": null,
    "Iris Ely 847-306-2213": null,
    "Louis Chavey 650-686-1770": null,
    "Alyssa Shou 925-858-0608": null,
    "Chloe Lu 760-421-4932": null,
    "Alex Shen 630-853-6680": null,
    "Josh Prunty 440-371-3543": null,
    "Olivia Li 630-935-8930": null,
    "Joseph Shim 309-684-8021": null,
    "Leilani Kulkarni 773-397-2062": null,
  };

  const times = [];
  const indiv_signup_doc = getSpreadsheet(gdocIdIndiv);
  await indiv_signup_doc.loadInfo();
  const sheet = indiv_signup_doc.sheetsByIndex[0];
  await sheet.loadCells("A3:Q13");
  if (data.cs) {
    console.log("Requesting CS times");
  } else {
    console.log("Requesting non cs times");
  }
  for (let i = 2; i < 13; i += 1) {
    for (let j = 4; j < 17; j += 4) {
      if (
        sheet.getCell(i, j).value &&
        (sheet.getCell(i, j - 1).value || sheet.getCell(i, j - 2).value) &&
        !sheet.getCell(i, j - 3).value
      ) {
        if (
          data.cs &&
          (sheet.getCell(i, j - 1).value in csInterviewers ||
            sheet.getCell(i, j - 2).value in csInterviewers)
        ) {
          times.push({
            time: sheet.getCell(i, 0).value,
            location: sheet.getCell(i, j).value,
            i: i,
            j: j - 3,
          });
        } else if (!data.cs) {
          times.push({
            time: sheet.getCell(i, 0).value,
            location: sheet.getCell(i, j).value,
            i: i,
            j: j - 3,
          });
        }
      }
    }
  }
  return times;
});

exports.getGITimes = onCall(async (request) => {
  const { data } = request;
  const times = [];
  const doc = getSpreadsheet(data.type === "social" ? gdocIdSocial : gdocIdGi);
  await doc.loadInfo();
  const sheet = doc.sheetsByIndex[0];
  await sheet.loadCells("A2:B3");
  for (let i = 1; i < 3; i += 1) {
    const signupCount = parseInt(sheet.getCell(i, 1).value, 10);
    const normalizedSignupCount =
      isNaN(signupCount) || signupCount < 0 ? 0 : signupCount;
    if (
      sheet.getCell(i, 0).value &&
      normalizedSignupCount < GI_CAPACITY_PER_ROW
    ) {
      times.push({
        time: sheet.getCell(i, 0).value,
        i: i,
        j: -1,
        location: data.type === "social" ? "Tech F281" : "Tech M345",
      });
    }
  }
  console.log(times.length);
  return times;
});

exports.beforeAcc = beforeUserCreated(async (event) => {
  const user = event.data;
  if (user && user.email && user.email.includes("northwestern.edu")) {
    console.log("User allowed\n");
    await rush_users
      .child(user.uid)
      .set({ email: user.email, completed_application: false });
    return;
  }
  console.log("User not allowed\n");
  throw new IdentityHttpsError(
    "permission-denied",
    "Must use a Northwestern email."
  );
});

exports.publishResults = onCall(
  { secrets: [sendinbluePassword] },
  async (request) => {
    const { auth } = request;
    if (!auth) {
      throw new HttpsError("unauthenticated", "Authentication required.");
    }
    const callerSnap = await rush_users.child(auth.uid).once("value");
    if (!callerSnap.val() || !callerSnap.val().admin) {
      throw new HttpsError("permission-denied", "Admin access required.");
    }

    const isEmulator = process.env.FUNCTIONS_EMULATOR === "true";
    const transporter = isEmulator ? null : getTransporter();
    const usersSnapshot = await rush_users.once("value");
    const users = usersSnapshot.val() || {};

    for (const uid in users) {
      const user = users[uid];
      if (!user.email || !user.fullName) {
        continue;
      }
      // Never email seeded mock applicants or send real emails from the emulator.
      if (
        isEmulator ||
        String(uid).startsWith("fake_") ||
        user.mock === true ||
        /@(example\.com)$/i.test(user.email)
      ) {
        console.log("Skipping email (emulator/mock): " + uid);
        continue;
      }
      try {
        const mailOptions = {
          from: "KTP Northwestern <rush@ktpnu.com>",
          to: user.email,
          subject: "KTP Application Update",
          html:
            '<!DOCTYPE html><html>  <head>    <meta name="viewport" content="width=device-width, initial-scale=1.0">    <meta http-equiv="Content-Type" content="text/html; charset=UTF-8">    <title>KTP Application Update</title>    <style>@media only screen and (max-width: 620px) {  table.body h1 {    font-size: 28px !important;    margin-bottom: 10px !important;  }  table.body p,table.body ul,table.body ol,table.body td,table.body span,table.body a {    font-size: 16px !important;  }  table.body .wrapper,table.body .article {    padding: 10px !important;  }  table.body .content {    padding: 0 !important;  }  table.body .container {    padding: 0 !important;    width: 100% !important;  }  table.body .main {    border-left-width: 0 !important;    border-radius: 0 !important;    border-right-width: 0 !important;  }  table.body .btn table {    width: 100% !important;  }  table.body .btn a {    width: 100% !important;  }  table.body .img-responsive {    height: auto !important;    max-width: 100% !important;    width: auto !important;  }}@media all {  .ExternalClass {    width: 100%;  }  .ExternalClass,.ExternalClass p,.ExternalClass span,.ExternalClass font,.ExternalClass td,.ExternalClass div {    line-height: 100%;  }  .apple-link a {    color: inherit !important;    font-family: inherit !important;    font-size: inherit !important;    font-weight: inherit !important;    line-height: inherit !important;    text-decoration: none !important;  }  #MessageViewBody a {    color: inherit;    text-decoration: none;    font-size: inherit;    font-family: inherit;    font-weight: inherit;    line-height: inherit;  }  .btn-primary table td:hover {    background-color: #34495e !important;  }  .btn-primary a:hover {    background-color: #34495e !important;    border-color: #34495e !important;  }}</style>  </head>  <body style="background-color: #f6f6f6; font-family: sans-serif; -webkit-font-smoothing: antialiased; font-size: 14px; line-height: 1.4; margin: 0; padding: 0; -ms-text-size-adjust: 100%; -webkit-text-size-adjust: 100%;">    <span class="preheader" style="color: transparent; display: none; height: 0; max-height: 0; max-width: 0; opacity: 0; overflow: hidden; mso-hide: all; visibility: hidden; width: 0;">View your application status.</span>    <table role="presentation" border="0" cellpadding="0" cellspacing="0" class="body" style="border-collapse: separate; mso-table-lspace: 0pt; mso-table-rspace: 0pt; background-color: #f6f6f6; width: 100%;" width="100%" bgcolor="#f6f6f6">      <tr>        <td style="font-family: sans-serif; font-size: 14px; vertical-align: top;" valign="top">&nbsp;</td>        <td class="container" style="font-family: sans-serif; font-size: 14px; vertical-align: top; display: block; max-width: 580px; padding: 10px; width: 580px; margin: 0 auto;" width="580" valign="top">          <div class="content" style="box-sizing: border-box; display: block; margin: 0 auto; max-width: 580px; padding: 10px;">            <!-- START CENTERED WHITE CONTAINER -->            <table role="presentation" class="main" style="border-collapse: separate; mso-table-lspace: 0pt; mso-table-rspace: 0pt; background: #ffffff; border-radius: 3px; width: 100%;" width="100%">              <!-- START MAIN CONTENT AREA -->              <tr>                <td class="wrapper" style="font-family: sans-serif; font-size: 14px; vertical-align: top; box-sizing: border-box; padding: 20px;" valign="top">                  <table role="presentation" border="0" cellpadding="0" cellspacing="0" style="border-collapse: separate; mso-table-lspace: 0pt; mso-table-rspace: 0pt; width: 100%;" width="100%">                    <tr>                      <td style="font-family: sans-serif; font-size: 14px; vertical-align: top;" valign="top">                        <p style="font-family: sans-serif; font-size: 14px; font-weight: normal; margin: 0; margin-bottom: 15px;">Hello ' +
            user.fullName +
            ',</p>                        <p style="font-family: sans-serif; font-size: 14px; font-weight: normal; margin: 0; margin-bottom: 15px;">Please visit the rush portal to view the status of your rush application.</p>                        <table role="presentation" border="0" cellpadding="0" cellspacing="0" class="btn btn-primary" style="border-collapse: separate; mso-table-lspace: 0pt; mso-table-rspace: 0pt; box-sizing: border-box; width: 100%;" width="100%">                          <tbody>                            <tr>                              <td align="left" style="font-family: sans-serif; font-size: 14px; vertical-align: top; padding-bottom: 15px;" valign="top">                                <table role="presentation" border="0" cellpadding="0" cellspacing="0" style="border-collapse: separate; mso-table-lspace: 0pt; mso-table-rspace: 0pt; width: auto;">                                  <tbody>                                    <tr>                                      <td style="font-family: sans-serif; font-size: 14px; vertical-align: top; border-radius: 5px; text-align: center; background-color: #3498db;" valign="top" align="center" bgcolor="#3498db"> <a href="https://rush.ktpnu.com" target="_blank" style="border: solid 1px #3498db; border-radius: 5px; box-sizing: border-box; cursor: pointer; display: inline-block; font-size: 14px; font-weight: bold; margin: 0; padding: 12px 25px; text-decoration: none; text-transform: capitalize; background-color: #3498db; border-color: #3498db; color: #ffffff;">Rush Portal</a> </td>                                    </tr>                                  </tbody>                                </table>                              </td>                            </tr>                          </tbody>                        </table>                        <p style="font-family: sans-serif; font-size: 14px; font-weight: normal; margin: 0; margin-bottom: 15px;">Please contact rush@ktpnu.com if you have any further questions.</p><br>                        <p style="font-family: sans-serif; font-size: 14px; font-weight: normal; margin: 0; margin-bottom: 15px;">Sincerely,<br>KTP Rush Team</p>                      </td>                    </tr></table></td></tr></table></div></td></tr></table></body></html>',
        };
        if (user.dropped && !user.dropped_email_sent) {
          await rush_users.child(uid).update({ dropped_email_sent: true });
          await transporter.sendMail(mailOptions);
          console.log("Sent dropped email to " + user.email);
        } else if (!user.dropped) {
          await transporter.sendMail(mailOptions);
          console.log("Sent congrats email to " + user.email);
        }
      } catch (e) {
        console.log(e);
      }
    }
    console.log("Done sending results!");
    return true;
  }
);
