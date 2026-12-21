// Exercise the callable handlers with no credentials or network access.
const mockBooking = jest.fn();
const mockRequest = jest.fn();
const mockDB = new Map();
const mockMail = jest.fn();

jest.mock("nodemailer", () => ({
  createTransport: () => ({ sendMail: mockMail, close: jest.fn() }),
}));

process.env.FUNCTIONS_EMULATOR = "false";
process.env.SHEETS_CREDENTIALS = "{}";
process.env.SENDINBLUE_PASSWORD = "mock";
process.env.SENDINBLUE_USER = "mock";
jest.mock("google-auth-library", () => ({
  JWT: class {
    request = mockRequest;
  },
}));
jest.mock("firebase-admin/app", () => ({ initializeApp: jest.fn() }));
jest.mock("firebase-admin/database", () => {
  const ref = (path) => ({
    child: (key) => ref(`${path}/${key}`),
    get: async () => ({ exists: () => mockDB.has(path), val: () => mockDB.get(path) }),
    set: async (value) => {
      await mockBooking(value);
      mockDB.set(path, value);
    },
    transaction: async (update) => {
      const next = update(mockDB.get(path) ?? null);
      if (next === undefined) return { committed: false, snapshot: { val: () => mockDB.get(path) } };
      if (next === null) mockDB.delete(path);
      else mockDB.set(path, next);
      return { committed: true };
    },
  });
  return { getDatabase: () => ({ ref }) };
});

process.env.GDOC_ID_CC = "coffee";
process.env.GDOC_ID_GI = "group";
process.env.GDOC_ID_SOCIAL = "social";
process.env.GDOC_ID_INDIV = "individual";
const {
  reserveCCTime, reserveGITime, reserveIndivTime, getCCTimes, getIndivTimes,
  getGITimes, getInterviewers, beforeAcc, publishResults,
} = require("../index");

function login(uid, claims = {}) {
  return { uid, token: {
    email: uid + "@u.northwestern.edu", email_verified: true,
    firebase: { sign_in_provider: "google.com" }, ...claims,
  }};
}

function reserve(type, i, uid = "applicant") {
  const handler = { coffee: reserveCCTime, individual: reserveIndivTime }[type] ?? reserveGITime;
  const stage = { coffee: 2, social: 3, group: 3, individual: 4 }[type];
  mockDB.set("rush_users/" + uid, { completed_application: true, fullName: uid, stage });
  return handler.run({
    auth: login(uid),
    data: { type, i, j: 1, name: "ignored", phone: "3125550100" },
  });
}

beforeEach(() => {
  mockDB.clear();
  mockMail.mockReset();
  mockBooking.mockReset();
  mockRequest.mockReset();
});

afterEach(() => {
  expect([...mockDB.keys()].filter((key) => key.startsWith("rush_slot_locks/"))).toEqual([]);
});

test.each([
  ["coffee", 4], ["coffee", 30], ["coffee", "5"], ["coffee", 5.5],
  ["group", 0], ["group", 3], ["group", "1"], ["social", undefined],
])("%s rejects invalid index %p before accessing Sheets", async (type, i) => {
  expect(await reserve(type, i)).toBe(false);
  expect(mockRequest).not.toHaveBeenCalled();
  expect(mockBooking).not.toHaveBeenCalled();
});

test.each([
  ["coffee", 5, []],
  ["coffee", 5, [["9am"]]],
  ["coffee", 5, [["", "", "", "", "Lobby"]]],
  ["group", 2, [["9am", "0"]]],
  ["social", 1, [["", "0"]]],
])("%s skips missing or incomplete slot %p in %j", async (type, i, values) => {
  mockRequest.mockResolvedValue({ data: { values } });
  expect(await reserve(type, i)).toBe(false);
  expect(mockRequest).toHaveBeenCalledTimes(1);
  expect(mockRequest.mock.calls[0][0].method ?? "GET").toBe("GET");
  expect(mockBooking).not.toHaveBeenCalled();
});

test.each([
  ["coffee", 5, 0, ["F6"]],
  ["coffee", 29, 24, ["F30"]],
  ["group", 1, 0, ["C2", "B2"]],
  ["social", 2, 1, ["C3", "B3"]],
])("%s accepts valid index %i", async (type, i, offset, ranges) => {
  const values = Array.from({ length: offset }, () => []);
  values.push(type === "coffee" ? ["9am", "", "", "", "Lobby"] : ["9am", "0"]);
  mockRequest.mockResolvedValueOnce({ data: { values } });
  expect(await reserve(type, i)).toBe(true);
  expect(mockRequest).toHaveBeenCalledTimes(2);
  const [write] = mockRequest.mock.calls[1];
  expect(write.method).toBe("POST");
  expect(write.data.valueInputOption).toBe("RAW");
  expect(write.data.data[0].values[0][0]).toBe(type === "coffee" ? "applicant (3125550100)" : "applicant");
  expect(write.url).toContain(`/${type}/values:batchUpdate`);
  expect(write.data.data.map((entry) => entry.range)).toEqual(ranges);
  expect(mockBooking).toHaveBeenCalledWith(expect.objectContaining({ time: "9am" }));
});

const individualGrid = {
  data: {
    sheets: [{ data: [{ rowData: [
      { values: [{ formattedValue: "Friday / Lobby" }] },
      { values: [{ formattedValue: "9am" }, {}, { formattedValue: "Lee" }] },
    ] }] }],
  },
};

test.each([
  ["Physics", "Alex Rivera (3125550100) - Physics"],
  ["Computer Science,Physics, Math", "Alex Rivera (3125550100) - Computer Science, Physics, Math"],
  ["  ", "Alex Rivera (3125550100)"],
  [undefined, "Alex Rivera (3125550100)"],
])("individual signup uses the saved majors %j in the Sheets cell", async (major, expected) => {
  mockDB.set("rush_users/alex", {
    completed_application: true, fullName: "Alex Rivera", stage: 4, major,
  });
  mockRequest.mockResolvedValue(individualGrid);
  expect(await reserveIndivTime.run({
    auth: login("alex"),
    data: { i: 19, j: 1, phone: "3125550100", major: "ignored" },
  })).toBe(true);
  expect(mockRequest.mock.calls[1][0].data.data).toEqual([{ range: "B20", values: [[expected]] }]);
});

test.each([false, true])("individual slots can be listed and booked before staffing (cs=%s)", async (cs) => {
  mockDB.set("rush_users/alex", {
    completed_application: true, fullName: "Alex Rivera", stage: 4, cs,
  });
  const auth = login("alex");
  const rowData = [
    { values: [{ formattedValue: "Friday / Lobby" }] },
    { values: [{ formattedValue: "9am" }] },
    { values: [{ formattedValue: "10am" }, { formattedValue: "Taken" }] },
    { values: [{ formattedValue: "11am" }, {}, { formattedValue: "Lee" }] },
    { values: [{ formattedValue: "12pm" }, {}, {}, {
      formattedValue: "Sam", effectiveFormat: { backgroundColor: { blue: 1 } },
    }] },
  ];
  mockRequest.mockResolvedValue({ data: { sheets: [{ data: [{ rowData }] }] } });
  const slots = await getIndivTimes.run({ auth });
  expect(slots.map(slot => slot.time)).toEqual(cs ? ["9am", "12pm"] : ["9am", "11am", "12pm"]);
  expect(await reserveIndivTime.run({ auth, data: { i: 20, j: 1, phone: "3125550100" } })).toBe(false);
  expect(await reserveIndivTime.run({ auth, data: { i: 19, j: 1, phone: "3125550100" } })).toBe(true);
  expect(mockBooking).toHaveBeenCalledWith({ time: "9am", location: "Lobby", row: 19, col: 1 });
});

test("only one applicant can claim an individual interview", async () => {
  mockRequest.mockResolvedValue(individualGrid);
  const results = await Promise.all([
    reserve("individual", 19, "one"),
    reserve("individual", 19, "two"),
  ]);
  expect(results.sort()).toEqual([false, true]);
  expect(mockBooking).toHaveBeenCalledTimes(1);
  expect(mockRequest).toHaveBeenCalledTimes(2);
  expect(mockRequest.mock.calls[1][0].data.data[0].range).toBe("B20");
});

test.each([
  ["coffee", 5, ["9am", "", "", "", "Lobby"], ["F6", "G6"]],
  ["group", 1, ["9am", "0"], ["C2", "D2"]],
  ["social", 1, ["9am", "24", ...Array(24).fill("taken")], ["AA2"]],
])("%s rechecks the row after another signup", async (type, i, initial, expected) => {
  const row = [...initial];
  const targets = [];
  mockRequest.mockImplementation(async ({ method, data }) => {
    if (method !== "POST") return { data: { values: [[...row]] } };
    const [name, count] = data.data;
    targets.push(name.range);
    row.push(name.values[0][0]);
    if (count) row[1] = count.values[0][0];
  });
  const results = await Promise.all([reserve(type, i, "one"), reserve(type, i, "two")]);
  expect(targets).toEqual(expected);
  expect(results.filter(Boolean)).toHaveLength(expected.length);
  expect(mockBooking).toHaveBeenCalledTimes(expected.length);
  if (type !== "coffee") expect(row[1]).toBe(row.length - 2);
});

test("two tabs cannot book different times for the same event", async () => {
  mockRequest.mockResolvedValue({ data: { values: [["9am"], ["10am"]] } });
  const results = await Promise.all([reserve("group", 1), reserve("group", 2)]);
  expect(results.sort()).toEqual([false, true]);
  expect(await reserve("group", 2)).toBe(false);
  expect(mockRequest).toHaveBeenCalledTimes(2);
  expect(mockBooking).toHaveBeenCalledTimes(1);
});

test("the same applicant can book separate events concurrently", async () => {
  mockRequest.mockResolvedValue({ data: { values: [["9am"]] } });
  expect(await Promise.all([reserve("social", 1), reserve("group", 1)])).toEqual([true, true]);
});

test("failed sheet write leaves no booking and allows a retry", async () => {
  mockRequest.mockResolvedValueOnce(individualGrid)
    .mockRejectedValueOnce(new Error("write failed"))
    .mockResolvedValueOnce(individualGrid);
  const log = jest.spyOn(console, "error").mockImplementation(() => {});
  try {
    await expect(reserve("individual", 19)).rejects.toMatchObject({ code: "unavailable" });
  } finally {
    log.mockRestore();
  }
  expect(mockBooking).not.toHaveBeenCalled();
  expect(await reserve("individual", 19)).toBe(true);
});

test("failed booking write rolls back the sheet cell and allows retry", async () => {
  mockRequest.mockResolvedValueOnce(individualGrid).mockResolvedValueOnce({}).mockResolvedValueOnce({});
  mockBooking.mockRejectedValueOnce(new Error("rtdb down")).mockRejectedValueOnce(new Error("rtdb still down"));
  const log = jest.spyOn(console, "error").mockImplementation(() => {});
  try {
    await expect(reserve("individual", 19)).rejects.toMatchObject({ code: "unavailable" });
  } finally {
    log.mockRestore();
  }
  const rollbackCall = mockRequest.mock.calls.at(-1)[0];
  expect(rollbackCall.data.data).toEqual([{ range: "B20", values: [[""]] }]);
});

test("transient booking failure succeeds on retry without rolling back sheet", async () => {
  mockRequest.mockResolvedValueOnce(individualGrid).mockResolvedValueOnce({});
  mockBooking.mockRejectedValueOnce(new Error("transient blip"));
  expect(await reserve("individual", 19)).toBe(true);
  expect(mockRequest).toHaveBeenCalledTimes(2);
  expect(mockBooking).toHaveBeenCalledTimes(2);
});

test("a crashed worker's expired lock can be reclaimed", async () => {
  mockDB.set("rush_slot_locks/indiv_interviews/rows/19", { owner: "old", expiresAt: 1 });
  mockRequest.mockResolvedValue(individualGrid);
  expect(await reserve("individual", 19)).toBe(true);
});

test("cleanup never deletes another worker's lock", async () => {
  const path = "rush_slot_locks/indiv_interviews/rows/19";
  const newer = { owner: "new", expiresAt: Date.now() + 1000 };
  mockRequest.mockResolvedValue(individualGrid);
  mockBooking.mockImplementationOnce(() => mockDB.set(path, newer));
  expect(await reserve("individual", 19)).toBe(true);
  expect(mockDB.get(path)).toEqual(newer);
  mockDB.delete(path);
});

const eligible = { stage: 2, fullName: "Test Name", completed_application: true };

test.each([
  ["coffee", reserveCCTime, { i: 5 }, 2],
  ["individual", reserveIndivTime, { i: 19, j: 1 }, 4],
])("%s requires a ten-digit phone number on the server", async (_, handler, slot, stage) => {
  mockDB.set("rush_users/one", { ...eligible, stage });
  for (const phone of [undefined, "", "123456789", "12345678901", "312555010a", "312-555-0100", 3125550100]) {
    await expect(handler.run({ auth: login("one"), data: { ...slot, phone } }))
      .rejects.toMatchObject({ code: "invalid-argument" });
  }
  expect(mockRequest).not.toHaveBeenCalled();
});

test.each([
  null, { stage: 1 }, { stage: 3 }, { stage: 4 }, { stage: 5 }, { dropped: true },
  { pending_drop: true }, { completed_application: false }, { fullName: "" }, { admin: true },
])("rejects an ineligible profile %j before accessing Sheets", async (override) => {
  if (override) mockDB.set("rush_users/one", { ...eligible, ...override });
  const request = { auth: login("one"), data: { i: 5, phone: "3125550100" } };
  await expect(reserveCCTime.run(request)).rejects.toMatchObject({ code: "permission-denied" });
  await expect(getCCTimes.run(request)).rejects.toMatchObject({ code: "permission-denied" });
  expect(mockRequest).not.toHaveBeenCalled();
});

test("all booking and contact handlers enforce the event stage", async () => {
  mockDB.set("rush_users/one", eligible);
  for (const handler of [getGITimes, reserveGITime, getIndivTimes, reserveIndivTime, getInterviewers]) {
    const data = handler === reserveIndivTime ? { i: 19, j: 1 } :
      { i: 1, type: "social", event: "indiv_interviews" };
    await expect(handler.run({ auth: login("one"), data })).rejects.toMatchObject({ code: "permission-denied" });
  }
  expect(mockRequest).not.toHaveBeenCalled();
});

test.each([
  [undefined, "unauthenticated"],
  [login("one", { email: "one@northwestern.edu.example.org" }), "permission-denied"],
  [login("one", { email_verified: false }), "permission-denied"],
  [login("one", { firebase: { sign_in_provider: "password" } }), "permission-denied"],
])("requires verified Northwestern Google login %#", async (auth, code) => {
  mockDB.set("rush_users/one", eligible);
  const request = { auth, data: { i: 5, type: "group" } };
  for (const handler of [getCCTimes, getGITimes, getIndivTimes, reserveCCTime, publishResults]) {
    await expect(handler.run(request)).rejects.toMatchObject({ code });
  }
  expect(mockRequest).not.toHaveBeenCalled();
});

test.each([
  ["a@northwestern.edu", true, "google.com", true],
  ["a.b@u.northwestern.edu", true, "google.com", true],
  ["a@othernorthwestern.edu", true, "google.com", false],
  ["a@northwestern.edu.invalid", true, "google.com", false],
  ["a@northwestern.edu", false, "google.com", false],
  ["a@northwestern.edu", true, "password", false],
])("signup for %s verified=%s provider=%s", async (email, emailVerified, providerId, allowed) => {
  const action = beforeAcc.run({
    data: { uid: "one", email, emailVerified }, additionalUserInfo: { providerId },
  });
  if (allowed) {
    await action;
    expect(mockDB.get("rush_users/one")).toEqual({ email, completed_application: false });
  } else {
    await expect(action).rejects.toMatchObject({ code: "permission-denied" });
    expect(mockBooking).not.toHaveBeenCalled();
  }
});

describe("round result email", () => {
  const send = (roundId) => publishResults.run({ auth: login("exec"), data: { roundId } });
  const applicant = (name, stage, dropped = false) => ({
    ...eligible, fullName: name, stage, dropped, email: name + "@u.northwestern.edu",
  });
  const publish = (round, uids) => mockDB.set("delib_rounds/" + round, {
    published: true, publishedAt: 123, participants: Object.fromEntries(uids.map(uid => [uid, true])),
  });
  const addresses = () => mockMail.mock.calls.map(([mail]) => mail.to).sort();
  beforeEach(() => mockDB.set("admin_emails/exec@u,northwestern,edu", true));

  test("an email-listed admin with an ordinary applicant profile receives their own round result once", async () => {
    const profile = applicant("exec", 2);
    mockDB.set("rush_users/exec", profile);
    mockDB.set("rush_users", { exec: profile });
    publish("networking", ["exec"]);
    expect(await send("networking")).toMatchObject({ sent: 1, failed: 0 });
    expect(await send("networking")).toMatchObject({ sent: 0, alreadySent: 1 });
    expect(addresses()).toEqual(["exec@u.northwestern.edu"]);
  });

  test("requires admin access and a valid published roster", async () => {
    await expect(send("coffee")).rejects.toMatchObject({ code: "failed-precondition" });
    mockDB.set("delib_rounds/coffee", { published: true, publishedAt: 123 });
    await expect(send("coffee")).rejects.toMatchObject({ code: "failed-precondition" });
    publish("coffee", ["one"]);
    mockDB.get("delib_rounds/coffee").published = false;
    await expect(send("coffee")).rejects.toMatchObject({ code: "failed-precondition" });
    for (const id of [undefined, "social", "group", "coffee/other"]) {
      await expect(send(id)).rejects.toMatchObject({ code: "invalid-argument" });
    }
    mockDB.delete("admin_emails/exec@u,northwestern,edu");
    await expect(send("coffee")).rejects.toMatchObject({ code: "permission-denied" });
    expect(mockMail).not.toHaveBeenCalled();
  });

  test("200 Networking decisions, then only each round's participants, including drops", async () => {
    let roster = Array.from({ length: 200 }, (_, i) => "applicant" + i);
    const users = {};
    mockDB.set("rush_users", users);
    for (const [round, next, dropped, total] of [
      ["networking", 2, 100, 200],
      ["coffee", 3, 40, 100],
      ["social_group", 4, 30, 60],
      ["indivs", 5, 10, 30],
    ]) {
      for (const [i, uid] of roster.entries()) {
        users[uid] = applicant(uid, i < dropped ? next - 1 : next, i < dropped);
      }
      publish(round, roster);
      expect(await send(round)).toEqual({ sent: total, failed: 0, alreadySent: 0, unconfirmed: 0 });
      expect(addresses()).toEqual(roster.map(uid => users[uid].email).sort());
      mockMail.mockClear();
      expect(await send(round)).toMatchObject({ sent: 0, alreadySent: total });
      expect(mockMail).not.toHaveBeenCalled();
      roster = roster.filter(uid => !users[uid].dropped);
    }
    expect(roster).toHaveLength(20);
  });

  test("uses the original roster even after later rounds and deduplicates email addresses", async () => {
    const users = {
      kept: { ...applicant("kept", 5), statusRound: "indivs" },
      duplicate: { ...applicant("KEPT", 5) },
      cut: applicant("cut", 2, true),
      earlier: applicant("earlier", 1, true),
      unrelated: applicant("unrelated", 3),
      draft: { ...applicant("draft", 3), completed_application: false },
      staff: { ...applicant("staff", 3), admin: true },
      reader: { ...applicant("reader", 3), readonly: true },
      mock: { ...applicant("mock", 3), mock: true },
      fake_1: applicant("fake", 3),
      "qa-rushee-test": applicant("test", 3),
      example: { ...applicant("example", 3), email: "test@example.com" },
    };
    mockDB.set("rush_users", users);
    publish("coffee", Object.keys(users).filter(uid => uid !== "unrelated"));
    await send("coffee");
    expect(addresses()).toEqual([users.cut.email, users.kept.email]);
  });

  test("the first round includes dropped applicants with no stage", async () => {
    mockDB.set("rush_users", { cut: applicant("cut", undefined, true) });
    publish("networking", ["cut"]);
    expect(await send("networking")).toMatchObject({ sent: 1 });
  });

  test("simultaneous requests claim each address once", async () => {
    mockDB.set("rush_users", { a: applicant("a", 3), b: applicant("b", 2, true) });
    publish("coffee", ["a", "b"]);
    await Promise.all([send("coffee"), send("coffee")]);
    expect(addresses()).toEqual(["a@u.northwestern.edu", "b@u.northwestern.edu"]);
  });

  test("resume retries only explicit rejections and skips uncertain deliveries", async () => {
    mockDB.set("rush_users", {
      rejected: applicant("rejected", 2, true), unknown: applicant("unknown", 3), sent: applicant("sent", 3),
    });
    publish("coffee", ["rejected", "unknown", "sent"]);
    mockMail.mockRejectedValueOnce(Object.assign(new Error("Rejected"), { responseCode: 451 }));
    mockMail.mockRejectedValueOnce(Object.assign(new Error("Connection lost after sending"), { code: "ECONNECTION" }));
    const log = jest.spyOn(console, "error").mockImplementation(() => {});
    try {
      expect(await send("coffee")).toEqual({ sent: 1, alreadySent: 0, failed: 1, unconfirmed: 1 });
      expect(mockDB.get("delib_rounds/coffee/emailsComplete")).toBeUndefined();
      mockMail.mockClear();
      expect(await send("coffee")).toEqual({ sent: 1, alreadySent: 1, failed: 0, unconfirmed: 1 });
      expect(mockDB.get("delib_rounds/coffee/emailsComplete")).toBeUndefined();
      expect(addresses()).toEqual(["rejected@u.northwestern.edu"]);
    } finally {
      log.mockRestore();
    }
  });

  test("marks emailsComplete when all deliveries succeed", async () => {
    mockDB.set("rush_users", { a: applicant("a", 3) });
    publish("coffee", ["a"]);
    expect(await send("coffee")).toEqual({ sent: 1, alreadySent: 0, failed: 0, unconfirmed: 0 });
    expect(mockDB.get("delib_rounds/coffee/emailsComplete")).toBe(true);
  });

  test("a lost receipt after SMTP acceptance cannot trigger a second send", async () => {
    mockDB.set("rush_users", { one: applicant("one", 3) });
    publish("coffee", ["one"]);
    mockBooking.mockRejectedValueOnce(new Error("Database unavailable"));
    await expect(send("coffee")).rejects.toThrow("Database unavailable");
    expect(await send("coffee")).toMatchObject({ sent: 0, unconfirmed: 1 });
    expect(mockMail).toHaveBeenCalledTimes(1);
  });

  test("formats replyTo from config and HTML-escapes applicant names", async () => {
    mockDB.set("rush_config/contactEmail", "rush-help@ktpnu.com");
    mockDB.set("rush_users", {
      ada: { ...applicant("ada", 3), fullName: "Ada <O'Brien> & Co" },
    });
    publish("coffee", ["ada"]);
    expect(await send("coffee")).toEqual({ sent: 1, alreadySent: 0, failed: 0, unconfirmed: 0 });
    expect(mockMail).toHaveBeenCalledWith(expect.objectContaining({
      from: "KTP Northwestern <rush@ktpnu.com>",
      replyTo: "rush-help@ktpnu.com",
      to: "ada@u.northwestern.edu",
      subject: "KTP Application Update",
      html: expect.stringContaining("Hello Ada &lt;O'Brien&gt; &amp; Co,"),
    }));
  });

  test("short-circuits in emulator mode without opening an SMTP transport", async () => {
    mockDB.set("rush_users", { ada: applicant("ada", 3) });
    publish("coffee", ["ada"]);
    const createTransportSpy = jest.spyOn(require("nodemailer"), "createTransport");
    let emuPublish;
    process.env.FUNCTIONS_EMULATOR = "true";
    try {
      jest.isolateModules(() => {
        ({ publishResults: emuPublish } = require("../index"));
      });
      expect(await emuPublish.run({ auth: login("exec"), data: { roundId: "coffee" } }))
        .toEqual({ sent: 0, alreadySent: 0, failed: 0, unconfirmed: 0 });
      expect(createTransportSpy).not.toHaveBeenCalled();
    } finally {
      process.env.FUNCTIONS_EMULATOR = "false";
      createTransportSpy.mockRestore();
    }
  });
});
