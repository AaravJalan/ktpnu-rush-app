// Exercise the callable handlers with no credentials or network access.
const mockBooking = jest.fn();
const mockRequest = jest.fn();
const mockDB = new Map();
const mockMail = jest.fn();
const mockUpdate = jest.fn();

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
jest.mock("firebase-admin", () => {
  const ref = (path) => ({
    update: mockUpdate,
    child: (key) => ref(`${path}/${key}`),
    get: async () => ({ exists: () => mockDB.has(path), val: () => mockDB.get(path) }),
    set: async (value) => {
      await mockBooking(value);
      mockDB.set(path, value);
    },
    transaction: async (update) => {
      const next = update(mockDB.get(path) ?? null);
      if (next === undefined) return { committed: false };
      if (next === null) mockDB.delete(path);
      else mockDB.set(path, next);
      return { committed: true };
    },
  });
  return {
    initializeApp: jest.fn(),
    credential: { cert: jest.fn() },
    database: () => ({ ref }),
  };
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
  mockUpdate.mockReset();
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

test("only admins can publish and failed emails stay unmarked", async () => {
  const request = { auth: login("exec") };
  await expect(publishResults.run(request)).rejects.toMatchObject({ code: "permission-denied" });
  expect(mockMail).not.toHaveBeenCalled();
  mockDB.set("admin_emails/exec@u,northwestern,edu", true);
  const recipient = { ...eligible, email: "test@u.northwestern.edu" };
  mockDB.set("rush_users", {
    draft: { ...recipient, completed_application: false },
    skipped: { ...recipient, dropped: true, dropped_email_sent: true },
    mock: { ...recipient, mock: true },
    cut: { ...recipient, dropped: true },
    kept: recipient,
  });
  mockMail.mockRejectedValueOnce(new Error("SMTP unavailable"));
  const log = jest.spyOn(console, "error").mockImplementation(() => {});
  try {
    await expect(publishResults.run(request)).resolves.toEqual({ sent: 1, failed: 1 });
    expect(mockMail).toHaveBeenCalledTimes(2);
    expect(mockUpdate).not.toHaveBeenCalled();
  } finally {
    log.mockRestore();
  }
  mockDB.set("rush_users", { cut: { ...recipient, dropped: true } });
  await expect(publishResults.run(request)).resolves.toEqual({ sent: 1, failed: 0 });
  expect(mockUpdate).toHaveBeenCalledWith({ dropped_email_sent: true });
});
