// A small check of the progress functions, with no test framework.
// Run it with: node lib/progress/progress.check.ts   (Node 23.6 or later)
// It prints "progress checks passed" or stops at the first failure.
import assert from "node:assert/strict";
import {
  canOverwrite,
  emptyProgress,
  isComplete,
  markComplete,
  mergeProgress,
  nextDay,
  parseProgress,
  planDays,
  PROGRESS_VERSION,
  serializeProgress,
  type ProgressRecord,
} from "./progress.ts";
import {
  progressKey,
  readProgress,
  writeProgress,
  type ProgressStorage,
} from "./storage.ts";

const PLAN = "christmas-week";
const EMPTY = emptyProgress(PLAN);
const at = new Date("2026-12-21T07:30:00Z");
const ids = ["christmas-week-01", "christmas-week-02", "christmas-week-03"];
const statuses = (days: ReturnType<typeof planDays>) => days.map((day) => day.status);
const record = (completed: string[], updatedAt: string | null = null): ProgressRecord => ({
  version: PROGRESS_VERSION,
  planId: PLAN,
  completed,
  updatedAt,
});

// The empty record has the agreed shape.
assert.deepEqual(EMPTY, { version: 1, planId: PLAN, completed: [], updatedAt: null });

// Missing, empty, corrupt, other-plan and other-version values read as no
// progress, without throwing.
for (const raw of [
  null,
  undefined,
  "",
  "{",
  "not json",
  "null",
  "42",
  "[]",
  '"text"',
  "{}",
  '{"version":1,"planId":"christmas-week"}',
  '{"version":1,"planId":"christmas-week","completed":{}}',
  '{"version":1,"planId":"christmas-week","completed":"christmas-week-01"}',
  '{"version":1,"planId":"advent","completed":["christmas-week-01"]}',
  '{"version":1,"completed":["christmas-week-01"]}',
  '{"version":"1","planId":"christmas-week","completed":["christmas-week-01"]}',
  '{"version":0,"planId":"christmas-week","completed":["christmas-week-01"]}',
  '{"version":2,"planId":"christmas-week","completed":["christmas-week-01"]}',
]) {
  assert.deepEqual(parseProgress(raw, PLAN), EMPTY, `parse ${String(raw)}`);
}

// Bad ids are dropped, repeats removed, order made canonical; a bad time is null.
assert.deepEqual(
  parseProgress(
    JSON.stringify({
      version: 1,
      planId: PLAN,
      completed: [ids[1], 5, "", null, ids[0], ids[1], {}],
      updatedAt: "yesterday-ish",
    }),
    PLAN,
  ),
  record([ids[0], ids[1]]),
);

// Completing a day: by id, versioned, timestamped, round-trips as plain JSON.
const one = markComplete(EMPTY, ids[0], at);
assert.deepEqual(one, record([ids[0]], "2026-12-21T07:30:00.000Z"));
assert.deepEqual(EMPTY.completed, [], "the empty record is not changed");
assert.deepEqual(JSON.parse(serializeProgress(one)), {
  version: 1,
  planId: PLAN,
  completed: [ids[0]],
  updatedAt: "2026-12-21T07:30:00.000Z",
});
assert.deepEqual(parseProgress(serializeProgress(one), PLAN), one);
// Completing again changes nothing, not even the time.
assert.equal(markComplete(one, ids[0], new Date("2026-12-25T00:00:00Z")), one);
assert.equal(markComplete(one, "", at), one, "an empty id is ignored");
assert.equal(markComplete(EMPTY, ids[1], new Date(NaN)).updatedAt, null);

// A fresh reader: Day 1 is next, all seven days are listed.
const fresh = planDays(ids.slice(0, 1), 7, EMPTY);
assert.equal(fresh.length, 7);
assert.deepEqual(statuses(fresh), ["next", ...Array(6).fill("upcoming")]);
assert.deepEqual(nextDay(fresh), { day: 1, sessionId: ids[0], status: "next" });
assert.deepEqual(fresh.slice(1).map((day) => day.sessionId), Array(6).fill(null));

// Day 1 done with only Day 1 written: Day 2 is next but has no session yet.
const afterOne = planDays(ids.slice(0, 1), 7, one);
assert.deepEqual(statuses(afterOne).slice(0, 3), ["complete", "next", "upcoming"]);
assert.deepEqual(nextDay(afterOne), { day: 2, sessionId: null, status: "next" });

// Missed days never complete or skip anything: the next day comes from what
// was completed, not from dates.
assert.equal(nextDay(planDays(ids, 7, one))?.sessionId, ids[1]);
// Praying a later day out of order still leaves the earliest gap as next.
assert.deepEqual(statuses(planDays(ids, 7, markComplete(one, ids[2], at))).slice(0, 4), [
  "complete",
  "next",
  "complete",
  "upcoming",
]);

// Keyed by id, not position: reordering keeps Day 1 complete, and an id the
// plan no longer has is ignored for display but kept in the record.
assert.deepEqual(statuses(planDays([ids[1], ids[0]], 7, one)).slice(0, 3), [
  "next",
  "complete",
  "upcoming",
]);
const unknown = markComplete(EMPTY, "old-session-id", at);
assert.deepEqual(statuses(planDays(ids, 7, unknown)).slice(0, 2), ["next", "upcoming"]);
assert.equal(isComplete(parseProgress(serializeProgress(unknown), PLAN), "old-session-id"), true);

// Every day complete: no next day. More sessions than the length still list.
const all = ids.reduce<ProgressRecord>((progress, id) => markComplete(progress, id, at), EMPTY);
assert.equal(nextDay(planDays(ids, 3, all)), null);
assert.equal(planDays(ids, 2, EMPTY).length, 3);

// Merging is a union, order-independent, and keeps the later time.
const a = record([ids[0], ids[2]], "2026-12-21T07:30:00.000Z");
const b = record([ids[1], ids[0]], "2026-12-22T07:30:00.000Z");
assert.deepEqual(mergeProgress(a, b), record(ids, "2026-12-22T07:30:00.000Z"));
assert.deepEqual(mergeProgress(a, b), mergeProgress(b, a));
assert.deepEqual(mergeProgress(a, EMPTY), a);
assert.deepEqual(mergeProgress(EMPTY, a), a);
assert.equal(mergeProgress(a, { ...b, planId: "advent" }), a, "other plans are not merged in");

// A record written by a newer app version is never overwritten.
assert.equal(canOverwrite(null), true);
assert.equal(canOverwrite("{corrupt"), true);
assert.equal(canOverwrite(serializeProgress(one)), true);
assert.equal(canOverwrite('{"version":2,"planId":"christmas-week","days":{}}'), false);

// Storage: one key per plan; missing, throwing (private mode, full) and
// corrupt storage don't throw.
assert.equal(progressKey(PLAN), "divina.progress.christmas-week");
function memoryStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  const storage: ProgressStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => void values.set(key, value),
  };
  return { storage, values };
}
const broken: ProgressStorage = {
  getItem() {
    throw new Error("SecurityError");
  },
  setItem() {
    throw new Error("QuotaExceededError");
  },
};
assert.deepEqual(readProgress(null, PLAN), EMPTY);
assert.deepEqual(readProgress(broken, PLAN), EMPTY);
assert.equal(writeProgress(null, one), false);
assert.equal(writeProgress(broken, one), false);

const corrupt = memoryStorage({ [progressKey(PLAN)]: "}{ not json" });
assert.deepEqual(readProgress(corrupt.storage, PLAN), EMPTY);
assert.equal(writeProgress(corrupt.storage, one), true, "corrupt data is replaced by good data");
assert.deepEqual(readProgress(corrupt.storage, PLAN), one);
assert.deepEqual([...corrupt.values.keys()], [progressKey(PLAN)], "only this plan's key is written");

const newerValue = '{"version":2,"planId":"christmas-week","days":{"christmas-week-01":true}}';
const newer = memoryStorage({ [progressKey(PLAN)]: newerValue });
assert.equal(writeProgress(newer.storage, one), false);
assert.equal(newer.values.get(progressKey(PLAN)), newerValue);

// Two plans keep separate records.
const two = memoryStorage();
writeProgress(two.storage, one);
writeProgress(two.storage, markComplete(emptyProgress("advent"), "advent-01", at));
assert.deepEqual(readProgress(two.storage, PLAN), one);
assert.deepEqual(readProgress(two.storage, "advent").completed, ["advent-01"]);

console.log("progress checks passed");
