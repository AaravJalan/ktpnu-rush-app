// Exercise the callable handlers with no credentials or network access.
const mockBooking = jest.fn();
const mockRequest = jest.fn();
const mockDB = new Map();

jest.mock("../creds.json", () => ({}), { virtual: true });
jest.mock("google-auth-library", () => ({
  JWT: class {
    request = mockRequest;
  },
}));
jest.mock("firebase-admin", () => {
  const ref = (path) => ({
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
const { reserveCCTime, reserveGITime, reserveIndivTime } = require("../index");

function reserve(type, i, uid = "applicant") {
  const handler = { coffee: reserveCCTime, individual: reserveIndivTime }[type] ?? reserveGITime;
  return handler.run({
    auth: { uid },
    data: { type, i, j: 1, name: uid, phone: "5550100" },
  });
}

beforeEach(() => {
  mockDB.clear();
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
