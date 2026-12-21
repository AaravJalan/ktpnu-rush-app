const setCalls = [];
const updateCalls = [];
let mockPublicUsers = {};

jest.mock("firebase-admin/app", () => ({
  initializeApp: jest.fn((_, name) => ({ name })),
}));
jest.mock("firebase-admin/database", () => ({
  getDatabase: (app) => ({
    ref: (path) => ({
      get: async () => ({
        val: () => (app.name === "ktp-site-sync" && path === "public_users" ? mockPublicUsers : null),
      }),
      set: async (val) => setCalls.push({ app: app.name, path, val }),
      update: async (val) => updateCalls.push({ app: app.name, path, val }),
    }),
  }),
}));

const {
  emailKey,
  isNuEmail,
  isActiveMember,
  main,
} = require("../scripts/sync-ktp-member-emails");

class ExitSignal extends Error {
  constructor(code) {
    super(`EXIT_${code}`);
    this.code = code;
  }
}

beforeEach(() => {
  setCalls.length = 0;
  updateCalls.length = 0;
  mockPublicUsers = {
    active1: { email: "Ada.Lovelace@u.northwestern.edu", fullName: "Ada Lovelace" },
    active2: { email: "grace@northwestern.edu", firstName: "Grace", lastName: "Hopper" },
    longName: { email: "long@u.northwestern.edu", displayName: "x".repeat(140) },
    alum: { email: "alum@u.northwestern.edu", year: "Alumni", fullName: "Alum User" },
    disabled: { email: "off@u.northwestern.edu", allowed: false, fullName: "Disabled" },
    gmail: { email: "ext@gmail.com", fullName: "External" },
  };
});

test("emailKey, isNuEmail, and isActiveMember normalize and filter active NU members", () => {
  expect(emailKey("  Ada.Lovelace@u.northwestern.edu ")).toBe("ada,lovelace@u,northwestern,edu");
  expect(isNuEmail("a@u.northwestern.edu")).toBe(true);
  expect(isNuEmail("a@northwestern.edu")).toBe(true);
  expect(isNuEmail("a@gmail.com")).toBe(false);
  expect(isActiveMember({ email: "a@u.northwestern.edu" })).toBe(true);
  expect(isActiveMember({ allowed: false })).toBe(false);
  expect(isActiveMember({ year: "Alumni" })).toBe(false);
});

test("sync script leaves RTDB untouched during --dry-run and writes both nodes during --apply", async () => {
  const runWith = async (args) => {
    const prevArgv = process.argv;
    const logSpy = jest.spyOn(console, "log").mockImplementation(() => {});
    const exitSpy = jest.spyOn(process, "exit").mockImplementation((code) => {
      throw new ExitSignal(code);
    });
    process.argv = ["node", "sync-ktp-member-emails.js", ...args];
    try {
      await expect(main()).rejects.toMatchObject({ code: 0 });
    } finally {
      process.argv = prevArgv;
      logSpy.mockRestore();
      exitSpy.mockRestore();
    }
  };

  await runWith(["--dry-run"]);
  expect(setCalls).toEqual([]);
  expect(updateCalls).toEqual([]);

  await runWith(["--apply"]);
  expect(setCalls).toEqual([{
    app: "rush-ktp-sync",
    path: "ktp_member_emails",
    val: {
      "ada,lovelace@u,northwestern,edu": true,
      "grace@northwestern,edu": true,
      "long@u,northwestern,edu": true,
    },
  }]);
  expect(updateCalls).toEqual([{
    app: "rush-ktp-sync",
    path: "ktp_member_names",
    val: {
      "ada,lovelace@u,northwestern,edu": "Ada Lovelace",
      "grace@northwestern,edu": "Grace Hopper",
      "long@u,northwestern,edu": "x".repeat(120),
    },
  }]);
});
