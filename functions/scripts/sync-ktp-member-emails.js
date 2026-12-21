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
const { initializeApp } = require("firebase-admin/app");
const { getDatabase } = require("firebase-admin/database");

function emailKey(email) {
  return String(email || "")
    .trim()
    .toLowerCase()
    .replace(/\./g, ",");
}

function isNuEmail(email) {
  return /@(u\.)?northwestern\.edu$/i.test(String(email || "").trim());
}

function isActiveMember(profile) {
  if (!profile || profile.allowed === false) return false;
  if (String(profile.year || "").trim().toLowerCase() === "alumni") return false;
  return true;
}

async function main() {
  const apply = process.argv.includes("--apply");
  const siteApp = initializeApp(
    {
      databaseURL: "https://ktp-site-default-rtdb.firebaseio.com/",
    },
    "ktp-site-sync"
  );
  const rushApp = initializeApp(
    {
      databaseURL: "https://rush-ktp-903f6-default-rtdb.firebaseio.com/",
    },
    "rush-ktp-sync"
  );

  const publicUsers = (await getDatabase(siteApp).ref("public_users").get()).val() || {};
  const members = {};
  const memberNames = {};
  for (const profile of Object.values(publicUsers)) {
    if (!isActiveMember(profile)) continue;
    const email = profile?.email;
    if (!isNuEmail(email)) continue;
    const key = emailKey(email);
    members[key] = true;
    const name = String(
      profile?.fullName ||
      profile?.name ||
      profile?.displayName ||
      [profile?.firstName, profile?.lastName].filter(Boolean).join(" ")
    ).trim();
    if (name) memberNames[key] = name.slice(0, 120);
  }

  console.log(
    `Found ${Object.keys(members).length} NU member emails (${Object.keys(memberNames).length} with names) on nuKTPsite`
  );
  if (!apply) {
    console.log("Dry run only. Re-run with --apply to write ktp_member_emails on rush-ktp-903f6.");
    process.exit(0);
  }

  await getDatabase(rushApp).ref("ktp_member_emails").set(members);
  if (Object.keys(memberNames).length > 0) {
    await getDatabase(rushApp).ref("ktp_member_names").update(memberNames);
  }
  console.log("Wrote ktp_member_emails and ktp_member_names on rush-ktp-903f6");
  process.exit(0);
}

module.exports = { emailKey, isNuEmail, isActiveMember, main };

if (require.main === module) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
