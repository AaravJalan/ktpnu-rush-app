// Local files only. The live app reads both deadline fields from RTDB /rush_config.
const fs = require("node:fs");
const path = require("node:path");

function chicagoTime(iso) {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms) || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d[+-]\d\d:\d\d$/.test(iso)) {
    throw new Error("Use an ISO applicationDeadline with seconds and a Chicago UTC offset.");
  }
  const chicago = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Chicago", hourCycle: "h23",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  });
  const p = Object.fromEntries(chicago.formatToParts(ms).map(({ type, value }) => [type, value]));
  const local = p.year + "-" + p.month + "-" + p.day + "T" + p.hour + ":" + p.minute + ":" + p.second;
  if (!iso.startsWith(local)) throw new Error("Invalid Chicago date, time or UTC offset for applicationDeadline.");
  return ms;
}

function syncDeadline(dir, check) {
  const read = (file) => fs.readFileSync(path.join(dir, file), "utf8");
  const { applicationDeadline } = JSON.parse(read("rush_config.json"));
  const ms = chicagoTime(applicationDeadline);
  const changes = [];
  for (const [file, pattern] of [
    ["rush_config.json", /("applicationDeadlineMs"\s*:\s*)\d+/g],
    ["database.rules.json", /(child\('applicationDeadlineMs'\)\.val\(\)\s*:\s*)\d+/g],
    ["storage.rules", /(request\.time\.toMillis\(\)\s*<=\s*)\d+/g],
  ]) {
    const source = read(file);
    if (source.match(pattern)?.length !== 1) throw new Error("Expected one deadline in " + file);
    const result = source.replace(pattern, (_, prefix) => prefix + ms);
    if (file.endsWith(".json")) JSON.parse(result);
    if (source !== result) changes.push([file, result]);
  }
  if (check && changes.length) {
    const files = changes.map(([file]) => file).join(", ");
    throw new Error("Deadline mismatch in " + files + ". Run npm run sync-deadline.");
  }
  for (const [file, result] of changes) fs.writeFileSync(path.join(dir, file), result);
  return { applicationDeadline, ms };
}

if (require.main === module) {
  const { applicationDeadline, ms } = syncDeadline(path.resolve(__dirname, ".."), process.argv.includes("--check"));
  console.log("Local application deadline", applicationDeadline, "America/Chicago", ms);
}
module.exports = { syncDeadline };
