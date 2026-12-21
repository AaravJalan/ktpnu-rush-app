const { createVerify, generateKeyPairSync } = require("node:crypto");
const { initializeApp, deleteApp } = require("firebase-admin/app");
const { getDatabase } = require("firebase-admin/database");
const { JWT } = require("google-auth-library");
const nodemailer = require("nodemailer");

function verifyRs256Jwt(token, publicKey) {
  const parts = token.split(".");
  expect(parts).toHaveLength(3);
  const verifier = createVerify("RSA-SHA256");
  verifier.update(`${parts[0]}.${parts[1]}`);
  expect(verifier.verify(publicKey, parts[2], "base64url")).toBe(true);
  return {
    header: JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8")),
    payload: JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")),
  };
}

describe("upgraded dependencies compatibility", () => {
  test("google-auth-library v11 JWT signs assertions and executes GET/POST Sheets requests", async () => {
    const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
    const jwt = new JWT({
      email: "sheets-bot@example.iam.gserviceaccount.com",
      key: privateKey.export({ type: "pkcs8", format: "pem" }),
      scopes: ["https://www.googleapis.com/auth/spreadsheets"],
    });

    const requests = [];
    jwt.transporter.defaults.fetchImplementation = async (url, init = {}) => {
      const target = String(url);
      requests.push({ url: target, method: init.method || "GET", headers: init.headers, body: init.body });
      if (target === "https://oauth2.googleapis.com/token") {
        return new Response(JSON.stringify({
          access_token: "test-access-token",
          expires_in: 3600,
          token_type: "Bearer",
        }), { status: 200, headers: { "content-type": "application/json" } });
      }
      if (target.includes("values:batchUpdate")) {
        return new Response(JSON.stringify({ totalUpdatedCells: 1 }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ values: [["9am", "", "", "", "Lobby"]] }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    };

    const getRes = await jwt.request({
      url: "https://sheets.googleapis.com/v4/spreadsheets/doc/values/A1%3AE2",
    });
    expect(getRes.data).toEqual({ values: [["9am", "", "", "", "Lobby"]] });

    const postRes = await jwt.request({
      url: "https://sheets.googleapis.com/v4/spreadsheets/doc/values:batchUpdate",
      method: "POST",
      data: { valueInputOption: "RAW", data: [{ range: "F6", values: [["Ada (3125550100)"]] }] },
    });
    expect(postRes.data).toEqual({ totalUpdatedCells: 1 });

    expect(requests).toHaveLength(3);
    const tokenParams = new URLSearchParams(String(requests[0].body));
    expect(tokenParams.get("grant_type")).toBe("urn:ietf:params:oauth:grant-type:jwt-bearer");
    const parsed = verifyRs256Jwt(tokenParams.get("assertion"), publicKey);
    expect(parsed.header.alg).toBe("RS256");
    expect(parsed.payload.iss).toBe("sheets-bot@example.iam.gserviceaccount.com");
    expect(parsed.payload.scope).toBe("https://www.googleapis.com/auth/spreadsheets");

    expect(new Headers(requests[1].headers).get("authorization")).toBe("Bearer test-access-token");
    expect(new Headers(requests[2].headers).get("authorization")).toBe("Bearer test-access-token");
    expect(requests[2].method).toBe("POST");
    expect(JSON.parse(requests[2].body)).toEqual({
      valueInputOption: "RAW",
      data: [{ range: "F6", values: [["Ada (3125550100)"]] }],
    });
  });

  test("nodemailer v10 pooled options instantiate cleanly and format MIME messages", async () => {
    const pooled = nodemailer.createTransport({
      host: "smtp-relay.sendinblue.com",
      port: 587,
      requireTLS: true,
      pool: true,
      maxConnections: 1,
      maxRequeues: 0,
      auth: { user: "smtp-user", pass: "smtp-pass" },
    });
    expect(typeof pooled.sendMail).toBe("function");
    expect(typeof pooled.close).toBe("function");
    pooled.close();

    const stream = nodemailer.createTransport({
      streamTransport: true,
      newline: "unix",
      buffer: true,
    });
    const info = await stream.sendMail({
      from: "KTP Northwestern <rush@ktpnu.com>",
      replyTo: "ktpnorthwestern@gmail.com",
      to: "ada+passed1@u.northwestern.edu",
      subject: "KTP Application Update",
      html: "<p>Hello Ada,</p>",
    });
    const raw = info.message.toString("utf8");
    expect(raw).toContain("From: KTP Northwestern <rush@ktpnu.com>");
    expect(raw).toContain("Reply-To: ktpnorthwestern@gmail.com");
    expect(raw).toContain("To: ada+passed1@u.northwestern.edu");
    expect(raw).toContain("Subject: KTP Application Update");
    expect(raw).toContain("<p>Hello Ada,</p>");
    stream.close();
  });

  test("firebase-admin v14 modular initializeApp and getDatabase bind distinct named apps", async () => {
    const siteApp = initializeApp(
      { databaseURL: "https://demo-site-default-rtdb.firebaseio.com/" },
      "unit-test-site"
    );
    const rushApp = initializeApp(
      { databaseURL: "https://demo-rush-check-default-rtdb.firebaseio.com/" },
      "unit-test-rush"
    );
    try {
      const siteDb = getDatabase(siteApp);
      const rushDb = getDatabase(rushApp);
      expect(siteDb.app.name).toBe("unit-test-site");
      expect(rushDb.app.name).toBe("unit-test-rush");
      expect(siteDb.ref("public_users").key).toBe("public_users");
      expect(rushDb.ref("ktp_member_emails").key).toBe("ktp_member_emails");
    } finally {
      await Promise.all([deleteApp(siteApp), deleteApp(rushApp)]);
    }
  });
});
