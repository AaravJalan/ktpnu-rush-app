const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { test } = require("node:test");
const { syncDeadline } = require("./sync-deadline.cjs");

test("the checked-in deadline matches both rules and the RTDB config", () => {
  syncDeadline(path.resolve(__dirname, ".."), true);
});

test("sync checks Chicago time and updates only the three derived values", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "rush-deadline-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const files = ["rush_config.json", "database.rules.json", "storage.rules"];
  const read = (name) => fs.readFileSync(path.join(dir, name), "utf8");
  for (const file of files) fs.copyFileSync(path.join(__dirname, "..", file), path.join(dir, file));
  const config = JSON.parse(read(files[0]));
  const setDate = (applicationDeadline) => fs.writeFileSync(
    path.join(dir, files[0]), JSON.stringify({ ...config, applicationDeadline, applicationDeadlineMs: 1 })
  );
  for (const invalid of ["2027-01-11", "2027-02-30T19:00:00-06:00", "2027-07-11T19:00:00-06:00"]) {
    setDate(invalid);
    assert.throws(() => syncDeadline(dir, false), /Chicago/);
  }
  const summer = "2027-07-11T19:00:00-05:00";
  const expected = Date.UTC(2027, 6, 12, 0);
  setDate(summer);
  const original = files.map(read);
  assert.throws(() => syncDeadline(dir, true), /Deadline mismatch/);
  assert.deepEqual(files.map(read), original);
  syncDeadline(dir, false);
  assert.deepEqual(JSON.parse(read(files[0])), { ...config, applicationDeadline: summer, applicationDeadlineMs: expected });
  for (const i of [1, 2]) assert.equal(read(files[i]), original[i].replace(config.applicationDeadlineMs, expected));
  syncDeadline(dir, true);
});
