// Run with firebase emulators:exec --project demo-rush-check --only auth,database,storage "node --test scripts/rules.test.cjs"
const assert = require("node:assert/strict");
const { test, after } = require("node:test");
const { initializeApp, deleteApp } = require("firebase/app");
const { getAuth, connectAuthEmulator, signInWithCredential, GoogleAuthProvider } = require("firebase/auth");
const { getStorage, connectStorageEmulator, ref, uploadBytes, getDownloadURL, listAll } = require("firebase/storage");
const { applicationDeadlineMs } = require("../rush_config.json");

const projectId = "demo-rush-check";
assert.equal(process.env.GCLOUD_PROJECT, projectId, "Use the isolated demo project");
const { FIREBASE_AUTH_EMULATOR_HOST: authHost, FIREBASE_DATABASE_EMULATOR_HOST: dbHost,
  FIREBASE_STORAGE_EMULATOR_HOST: storageHost } = process.env;
for (const host of [authHost, dbHost, storageHost]) assert.match(host, /^127\.0\.0\.1:\d+$/);

const apps = [];
after(async () => { await Promise.all(apps.map(deleteApp)); });

async function account(email) {
  const app = initializeApp({ projectId, apiKey: "demo-key", storageBucket: projectId + ".firebasestorage.app" }, email);
  apps.push(app);
  const auth = getAuth(app);
  connectAuthEmulator(auth, "http://" + authHost, { disableWarnings: true });
  const storage = getStorage(app);
  connectStorageEmulator(storage, "127.0.0.1", Number(storageHost.split(":")[1]));
  const credential = GoogleAuthProvider.credential(JSON.stringify({ sub: email, email, email_verified: true }));
  const { user } = await signInWithCredential(auth, credential);
  return { storage, uid: user.uid, token: await user.getIdToken(), key: email.replaceAll(".", ","), email };
}

async function db(actor, path, value, allowed = true) {
  const url = new URL("http://" + dbHost + "/" + path + ".json");
  url.searchParams.set("ns", projectId + "-default-rtdb");
  if (actor) url.searchParams.set("auth", actor.token);
  const res = await fetch(url, {
    method: value === undefined ? "GET" : "PATCH",
    headers: actor ? {} : { Authorization: "Bearer owner" },
    body: JSON.stringify(value),
  });
  assert.equal(res.status, allowed ? 200 : 401, path + " " + res.statusText);
  return res.json();
}

test("applicant, member and admin permissions", { timeout: 25000 }, async () => {
  const applicant = await account("applicant@u.northwestern.edu");
  const lateApplicant = await account("late@u.northwestern.edu");
  const voter = await account("qa.voter@u.northwestern.edu");
  const readonlyUser = await account("readonly@u.northwestern.edu");
  const admin = await account("qa.admin@northwestern.edu");
  const outsider = await account("outsider@example.org");
  const path = "rush_users/" + applicant.uid;
  const latePath = "rush_users/" + lateApplicant.uid;
  const vote = "delib_votes/networking/" + voter.key;
  const alias = "11111111-1111-4111-8111-111111111111";
  const anonVote = "delib_votes_anon/networking/" + alias;
  await db(null, "", {
    rush_config: { applicationDeadlineMs: Date.now() + 60_000 },
    rush_users: {
      [applicant.uid]: { email: applicant.email, completed_application: false },
      [lateApplicant.uid]: { email: lateApplicant.email, completed_application: false },
      [readonlyUser.uid]: { email: readonlyUser.email, readonly: true },
    },
    admin_emails: { [admin.key]: true },
    ktp_member_emails: { [voter.key]: true },
    delib_rounds: null, delib_votes: null, voter_aliases: null, delib_votes_anon: null,
  });
  await db(outsider, "rush_users/" + outsider.uid, { fullName: "Test" }, false);
  await db(applicant, "rush_users", undefined, false);
  await db(applicant, "admin_emails", undefined, false);
  await db(applicant, "admin_emails/" + admin.key, undefined, false);
  await db(applicant, "admin_emails/" + applicant.key);
  await db(applicant, "ktp_member_emails/" + applicant.key);
  await db(applicant, "ktp_member_emails", { [applicant.key]: true }, false);
  for (const field of ["admin", "readonly", "stage", "flagged", "pending_drop", "dropped", "statusRound", "cs"]) {
    await db(applicant, path, { [field]: true }, false);
  }
  await db(applicant, path, { email: admin.email }, false);
  await db(applicant, path, { fullName: "Test" });
  await db(applicant, path, { gender: "", grade: "" }); // Drafts can be incomplete.
  const submission = { fullName: "Test", email: applicant.email, completed_application: true };
  await db(applicant, path, { ...submission, gender: "Male" }, false);
  await db(applicant, path, { ...submission, grade: "Junior" }, false);
  await db(applicant, path, { ...submission, gender: "Other", grade: "Junior" });
  await db(applicant, path, { completed_application: false }, false);
  await db(null, "rush_config", { applicationDeadlineMs: 1 });
  await db(lateApplicant, latePath, { fullName: "Too Late" }, false);
  await db(lateApplicant, latePath, { completed_application: true }, false);
  await db(null, "rush_config", { applicationDeadlineMs });
  await db(applicant, "rush_bookings/coffee_chats/" + applicant.uid);
  await db(applicant, "rush_bookings/coffee_chats/" + voter.uid, undefined, false);
  await db(applicant, "rush_bookings/coffee_chats/" + applicant.uid, { time: "9" }, false);
  await db(admin, "rush_users");
  const keep = { statusRound: "networking", flagged: false, pending_drop: false };
  const drop = { ...keep, pending_drop: true };
  await db(admin, path, { ...keep, stage: 2 }, false);
  await db(admin, path, { ...keep, statusRound: "coffee" }, false);
  await db(admin, "delib_rounds/coffee", { published: true, publishedAt: Date.now() }, false);
  await db(admin, path, { ...keep, flagged: true });
  await db(admin, path, drop);
  await db(admin, path, keep);
  await db(null, "rush_users/seeded", { completed_application: true, stage: 0, dropped: false });
  await db(null, latePath, { completed_application: true, fullName: "Second", stage: 1 });
  await db(admin, latePath, drop);
  await db(voter, "rush_users");
  await db(voter, path, { stage: 3 }, false);
  const rating = { stars: 4, note: "  Clear examples.\nGood teamwork.  " };
  await db(voter, vote, { [applicant.uid]: { ...rating, anonymous: false } });
  await db(voter, vote);
  await db(voter, "delib_votes", undefined, false);
  await db(readonlyUser, "delib_votes", undefined, false);
  await db(readonlyUser, "delib_votes_anon", undefined, false);
  const voter2 = await account("qa.voter2@u.northwestern.edu");
  await db(null, "ktp_member_emails", { [voter2.key]: true });
  await db(voter2, "voter_aliases", { [voter2.uid]: "22222222-2222-4222-8222-222222222222" });
  await db(voter2, "voter_aliases", { [voter2.uid]: "33333333-3333-4333-8333-333333333333" }, false);
  await db(null, "voter_aliases", { [voter.uid]: alias });
  await db(voter, "voter_aliases", { [voter.uid]: "22222222-2222-4222-8222-222222222222" }, false);
  await db(applicant, "voter_aliases/" + voter.uid, undefined, false);
  await db(admin, "voter_aliases/" + voter.uid, undefined, false);
  const namedPath = `${vote}/${applicant.uid}`;
  const anonPath = `${anonVote}/${applicant.uid}`;
  // A second vote must fail even if both paths are written in a single update.
  await db(voter, anonVote, { [applicant.uid]: { stars: 5 } }, false);
  await db(voter, "", {
    [namedPath]: { stars: 1 },
    [anonPath]: { stars: 5 },
  }, false);
  assert.deepEqual(await db(voter, namedPath), { ...rating, anonymous: false });
  assert.equal(await db(voter, anonPath), null);
  await db(voter, "", {
    [namedPath]: null,
    [anonPath]: { ...rating, updatedAt: 1 },
  });
  assert.equal(await db(voter, namedPath), null);
  assert.deepEqual(await db(voter, anonPath), { ...rating, updatedAt: 1 });
  await db(voter, vote, { [applicant.uid]: { stars: 2 } }, false);
  await db(voter, "", { [namedPath]: { ...rating, anonymous: false }, [anonPath]: null });
  assert.deepEqual(await db(voter, namedPath), { ...rating, anonymous: false });
  assert.equal(await db(voter, anonPath), null);
  await db(voter, "", { [namedPath]: null, [anonPath]: null });
  assert.equal(await db(voter, namedPath), null);
  assert.equal(await db(voter, anonPath), null);
  // Two tabs save opposite modes. Only one score and note may survive.
  await Promise.all([
    db(voter, "", { [namedPath]: { stars: 5, note: "named" }, [anonPath]: null }),
    db(voter, "", { [anonPath]: { stars: 5, note: "anonymous" }, [namedPath]: null }),
  ]);
  await db(voter2, "delib_votes/networking/" + voter2.key, { [applicant.uid]: { stars: 3 } });
  const ballots = {
    ...await db(admin, "delib_votes/networking"),
    ...await db(admin, "delib_votes_anon/networking"),
  };
  const votes = Object.values(ballots).map((byApplicant) => byApplicant[applicant.uid]);
  assert.deepEqual(votes.map((v) => v.stars).sort(), [3, 5]);
  assert.equal(votes.filter((v) => v.note).length, 1);

  // A save also repairs an old pair of conflicting records in an open round.
  await db(null, "", { [namedPath]: { stars: 1 }, [anonPath]: { stars: 4 } });
  await db(voter, "", { [namedPath]: null, [anonPath]: { stars: 0, note: "note only" } });
  assert.equal(await db(admin, namedPath), null);
  assert.deepEqual(await db(admin, anonPath), { stars: 0, note: "note only" });
  await db(voter, "delib_votes_anon", undefined, false);
  await db(admin, "delib_votes");
  await db(admin, "delib_votes_anon");
  await db(voter, "ktp_member_names", { [voter.key]: "QA Voter" });
  await db(voter, "ktp_member_names/" + voter.key);
  await db(voter, "ktp_member_names", { [voter.key]: "Overwrite" }, false);
  await db(admin, "ktp_member_names", { [voter.key]: "Admin Update" });
  await db(voter, "ktp_member_names", { [voter2.key]: "Other" }, false);
  await db(applicant, "ktp_member_names", { [applicant.key]: "Applicant" }, false);
  await db(voter, "ktp_member_names", undefined, false);
  await db(readonlyUser, "ktp_member_names", undefined, false);
  await db(admin, "ktp_member_names");
  const publish = (round, stage) => ({
    [`${path}/statusRound`]: round,
    [`${path}/stage`]: stage,
    [`${path}/dropped`]: false,
    [`${path}/pending_drop`]: false,
    [`${path}/flagged`]: false,
    [`delib_rounds/${round}`]: {
      published: true, publishedAt: { ".sv": "timestamp" }, participants: { [applicant.uid]: true },
    },
  });
  const networking = {
    ...publish("networking", 2),
    "rush_users/seeded/statusRound": "networking",
    "rush_users/seeded/stage": 2,
    "rush_users/seeded/dropped": false,
    "rush_users/seeded/pending_drop": false,
    "rush_users/seeded/flagged": false,
    [`${latePath}/statusRound`]: "networking",
    [`${latePath}/dropped`]: true,
    [`${latePath}/pending_drop`]: false,
    [`${latePath}/flagged`]: false,
  };
  const roundPath = "delib_rounds/networking";
  const metadata = networking[roundPath];
  // Both directions must match. An omitted decision or an extra recipient aborts publication.
  await db(admin, "", networking, false);
  metadata.participants[lateApplicant.uid] = true;
  metadata.participants.seeded = true;
  await db(admin, "", { [roundPath]: metadata }, false);
  await db(admin, "", { ...networking, [roundPath]: {
    ...metadata, participants: { ...metadata.participants, [voter.uid]: true },
  } }, false);
  await db(admin, "", { ...networking, [`${path}/stage`]: 4 }, false);
  assert.equal(await db(admin, "delib_rounds/networking"), null);
  const extraUser = await account("after.networking@u.northwestern.edu");
  await db(null, "rush_users/" + extraUser.uid, { email: extraUser.email, completed_application: false });
  await db(admin, "", {
    [roundPath]: { name: "Networking", published: true, publishedAt: { ".sv": "timestamp" } },
  }, false);
  await db(admin, "", networking);
  await db(extraUser, "rush_users/" + extraUser.uid, { fullName: "After Lock" }, false);
  await db(extraUser, "rush_users/" + extraUser.uid, { completed_application: true }, false);
  assert.deepEqual((await db(admin, roundPath)).participants, metadata.participants);
  await db(admin, roundPath + "/participants", { [applicant.uid]: null }, false);
  await db(admin, "result_emails/networking", { recipient: "sent" }, false);
  await db(voter, "result_emails/networking", undefined, false);
  assert.equal((await db(applicant, path)).stage, 2);
  assert.equal((await db(lateApplicant, latePath)).dropped, true);
  await db(admin, "", networking, false);
  await db(admin, "delib_rounds/networking", { published: false }, false);
  await db(admin, "delib_rounds", { networking: null }, false);
  await db(admin, latePath, { ...keep, dropped: false }, false);
  await db(admin, latePath, { ...keep, statusRound: "coffee", dropped: false }, false);
  await db(admin, path, { pending_drop: true }, false);
  await db(voter, vote, { [applicant.uid]: { stars: 2 } }, false);
  await db(voter, anonVote, { [applicant.uid]: { stars: 2 } }, false);

  for (const [round, stage] of [["coffee", 3], ["social_group", 4], ["indivs", 5]]) {
    await db(admin, path, { ...keep, statusRound: round, flagged: true });
    await db(admin, path, drop, false); // A stale networking tab.
    await db(admin, "", publish(round, stage), false); // Still flagged.
    await db(admin, path, { ...keep, statusRound: round });
    const extra = publish(round, stage);
    extra[`delib_rounds/${round}`].participants[lateApplicant.uid] = true;
    await db(admin, "", extra, false);
    await db(admin, "", publish(round, stage));
    assert.equal((await db(applicant, path)).stage, stage);
    await db(admin, path, { ...drop, statusRound: round }, false);
  }

  for (const [dir, suffix, contentType] of [
    ["rush_resumes", ".pdf", "application/pdf"], ["rush_pfps", ".png", "image/png"],
    ["rush_pfps", ".jpg", "image/jpeg"],
  ]) {
    const file = dir + "/" + applicant.uid + suffix;
    const own = ref(applicant.storage, file);
    const other = ref(voter.storage, file);
    const bytes = new Uint8Array([1, 2, 3]);
    const unauthorized = { code: "storage/unauthorized" };
    if (Date.now() > applicationDeadlineMs) {
      await assert.rejects(uploadBytes(own, bytes, { contentType }), unauthorized);
      continue;
    }
    await uploadBytes(own, bytes, { contentType });
    assert.match(await getDownloadURL(own), /^http:\/\/127\.0\.0\.1/);
    await assert.rejects(getDownloadURL(other), unauthorized);
    await assert.rejects(listAll(ref(voter.storage, dir)), unauthorized);
    await assert.rejects(uploadBytes(other, bytes, { contentType }), unauthorized);
    await assert.rejects(uploadBytes(own, bytes, { contentType: "text/html" }), unauthorized);
  }
});
