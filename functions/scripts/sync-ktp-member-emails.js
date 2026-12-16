/**
 * Sync nuKTPsite public_users emails → rush-ktp-903f6 ktp_member_emails.
 *
 * Usage (from ktpnu-rush-app):
 *   node functions/scripts/sync-ktp-member-emails.js --dry-run
 *   node functions/scripts/sync-ktp-member-emails.js --apply
 *
 * Reads ktp-site RTDB with Application Default / GOOGLE_APPLICATION_CREDENTIALS,
 * writes to rush-ktp-903f6 (or emulator if FIREBASE_DATABASE_EMULATOR_HOST is set).
 */
const admin = require("firebase-admin");

function emailKey(email) {
  return String(email || "")
    .trim()
    .toLowerCase()
    .replace(/\./g, ",");
}

function isNuEmail(email) {
  return /@(u\.)?northwestern\.edu$/i.test(String(email || "").trim());
}

async function main() {
  const apply = process.argv.includes("--apply");
  const siteApp = admin.initializeApp(
    {
      databaseURL: "https://ktp-site-default-rtdb.firebaseio.com/",
    },
    "ktp-site-sync"
  );
  const rushApp = admin.initializeApp(
    {
      databaseURL: "https://rush-ktp-903f6-default-rtdb.firebaseio.com/",
    },
    "rush-ktp-sync"
  );

  const publicUsers = (await siteApp.database().ref("public_users").get()).val() || {};
  const members = {};
  for (const profile of Object.values(publicUsers)) {
    const email = profile?.email;
    if (isNuEmail(email)) members[emailKey(email)] = true;
  }

  console.log(`Found ${Object.keys(members).length} NU member emails on nuKTPsite`);
  if (!apply) {
    console.log("Dry run only. Re-run with --apply to write ktp_member_emails on rush-ktp-903f6.");
    process.exit(0);
  }

  await rushApp.database().ref("ktp_member_emails").set(members);
  console.log("Wrote ktp_member_emails on rush-ktp-903f6");
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
