// A small check of the reminder functions, with no test framework.
// Run it with: npm run check:reminders   (or node lib/reminders/reminders.check.mjs)
// Works on Node 20.9 or later. It prints "reminders checks passed" or stops at the first failure.
//
// lib/reminders is TypeScript that imports .ts files, which Node 20 cannot load. esbuild
// (already a devDependency) bundles the library into memory, the same way
// scripts/check-plans.mjs does. Nothing is written to disk or installed.
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const HERE = path.dirname(fileURLToPath(import.meta.url));

async function loadLibrary() {
  const result = await build({
    stdin: {
      contents: [
        'export * from "./reminders.ts";',
        'export { nameProblem } from "../account/name.ts";',
        'export { markComplete, emptyProgress, serializeProgress } from "../progress/progress.ts";',
        'export { default as content } from "../../content/reminders/christmas-week.json";',
      ].join("\n"),
      resolveDir: HERE,
      sourcefile: "reminders-check.ts",
      loader: "ts",
    },
    bundle: true,
    format: "esm",
    platform: "node",
    write: false,
    logLevel: "silent",
  });
  const code = result.outputFiles[0].text;
  return import(`data:text/javascript;base64,${Buffer.from(code).toString("base64")}`);
}

const {
  buildRecord, isDue, localParts, minutesToTime, nextUnfinishedDay, parseRecord,
  parseReminderRequest, reminderMessage, timeToMinutes,
  content, nameProblem, markComplete, emptyProgress, serializeProgress,
} = await loadLibrary();

const sub = { endpoint: "https://web.push.apple.com/abc", keys: { p256dh: "AbC_-1", auth: "xyz_" } };
const ids = content.days.map((d) => d.sessionId);

// 30-minute steps
assert.equal(timeToMinutes("08:30"), 510);
assert.equal(timeToMinutes("08:15"), null);
assert.equal(timeToMinutes("24:00"), null);
assert.equal(minutesToTime(510), "08:30");

// time zones: 2026-12-21T22:00Z is 09:00 on 22 Dec in Sydney, 14:00 on 21 Dec in LA
const t = new Date("2026-12-21T22:00:00Z");
assert.deepEqual(localParts(t, "Australia/Sydney"), { date: "2026-12-22", minutes: 540 });
assert.deepEqual(localParts(t, "America/Los_Angeles"), { date: "2026-12-21", minutes: 840 });
assert.deepEqual(localParts(new Date("2026-12-21T08:00:00Z"), "UTC"), { date: "2026-12-21", minutes: 480 });

// validation
const bad = (b) => assert.equal(parseReminderRequest(b, nameProblem).ok, false);
const good = { name: "Ben", enabled: true, time: "08:00", timeZone: "Europe/London", subscription: sub };
assert.equal(parseReminderRequest(good, nameProblem).ok, true);
assert.equal(parseReminderRequest({ name: "Ben", enabled: false }, nameProblem).ok, true);
bad({ ...good, time: "08:10" });
bad({ ...good, timeZone: "Mars/Base" });
bad({ ...good, name: "" });
bad({ ...good, subscription: { ...sub, endpoint: "https://evil.example.com/x" } });
bad({ ...good, subscription: { ...sub, endpoint: "http://web.push.apple.com/x" } });
bad({ ...good, enabled: "yes" });

// due, late catch-up, one per day
const rec = { version: 1, minutes: 480, timeZone: "UTC", subscription: sub, lastSentDate: null };
assert.equal(isDue(rec, new Date("2026-12-21T07:59:00Z")).due, false);
assert.equal(isDue(rec, new Date("2026-12-21T08:00:00Z")).due, true);
assert.equal(isDue(rec, new Date("2026-12-21T15:00:00Z")).due, true); // late call
const sent = { ...rec, lastSentDate: "2026-12-21" };
assert.equal(isDue(sent, new Date("2026-12-21T08:30:00Z")).due, false);
assert.equal(isDue(sent, new Date("2026-12-22T08:00:00Z")).due, true);
// saving after the time has passed does not fire at once
const req = { enabled: true, name: "Ben", time: "08:00", timeZone: "UTC", subscription: sub };
assert.equal(isDue(buildRecord(req, null, new Date("2026-12-21T10:00:00Z")), new Date("2026-12-21T10:30:00Z")).due, false);
assert.equal(isDue(buildRecord(req, null, new Date("2026-12-21T06:00:00Z")), new Date("2026-12-21T08:00:00Z")).due, true);
assert.deepEqual(parseRecord(JSON.stringify(rec)), rec);
assert.equal(parseRecord('{"version":1}'), null);

// Dec 24/25 rule, local date
const d4 = content.days[3], d5 = content.days[4];
assert.equal(reminderMessage(d4, "2026-12-24").title, "Merry Christmas Eve");
assert.equal(reminderMessage(d4, "2026-12-25").title, "Merry Christmas Eve");
assert.equal(reminderMessage(d4, "2026-12-23").title, "Christmas Week · Day 4");
assert.equal(reminderMessage(d5, "2026-12-25").title, "Merry Christmas");
assert.equal(reminderMessage(d5, "2026-12-26").body.startsWith("Today marks Day 5"), true);
assert.equal(reminderMessage(d5, "2026-12-26").url, "/plan/christmas-week/day/5");

// next unfinished day, stop when complete
let p = emptyProgress("christmas-week");
assert.equal(nextUnfinishedDay(undefined, ids), 1);
p = markComplete(p, ids[0], new Date("2026-12-21T08:00:00Z"));
p = markComplete(p, ids[2], new Date("2026-12-23T08:00:00Z"));
const plans = { "christmas-week": JSON.parse(serializeProgress(p)) };
assert.equal(nextUnfinishedDay(plans, ids), 2);
for (const id of ids) p = markComplete(p, id, new Date("2026-12-27T08:00:00Z"));
assert.equal(nextUnfinishedDay({ "christmas-week": JSON.parse(serializeProgress(p)) }, ids), null);
console.log("reminders checks passed");
