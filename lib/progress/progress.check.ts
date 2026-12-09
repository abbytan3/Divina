// A small check of the progress functions, with no test framework.
// Run it with: node lib/progress/progress.check.ts   (Node 23.6 or later)
// It prints "progress checks passed" or stops at the first failure.
import assert from "node:assert/strict";
import {
  canOverwrite,
  EMPTY_PROGRESS,
  isComplete,
  markComplete,
  mergeProgress,
  nextDay,
  parseProgress,
  planDays,
  PROGRESS_VERSION,
  serializeProgress,
} from "./progress.ts";
import {
  PROGRESS_KEY,
  readProgress,
  writeProgress,
  type ProgressStorage,
} from "./storage.ts";

const at = new Date("2026-12-21T07:30:00Z");
const ids = ["christmas-week-01", "christmas-week-02", "christmas-week-03"];
const statuses = (days: ReturnType<typeof planDays>) => days.map((day) => day.status);

// Missing, empty and corrupt storage all read as no progress, without throwing.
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
  '{"version":1}',
  '{"version":1,"completed":[]}',
  '{"version":1,"completed":"christmas-week-01"}',
  '{"version":"1","completed":{"christmas-week-01":"x"}}',
  '{"version":0,"completed":{"christmas-week-01":"x"}}',
  '{"version":2,"completed":{"christmas-week-01":"x"}}',
]) {
  assert.deepEqual(parseProgress(raw), EMPTY_PROGRESS, `parse ${String(raw)}`);
}

// Bad entries are dropped and good ones kept; "__proto__" can't pollute anything.
const mixed = parseProgress(
  JSON.stringify({
    version: 1,
    completed: { "christmas-week-01": "2026-12-21T07:30:00.000Z", "": "x", "christmas-week-02": 5 },
  }).replace("{", '{"__proto__":{"polluted":true},'),
);
assert.deepEqual(Object.keys(mixed.completed), ["christmas-week-01"]);
assert.equal(({} as Record<string, unknown>).polluted, undefined);
const proto = parseProgress('{"version":1,"completed":{"__proto__":"2026-12-21"}}');
assert.equal(isComplete(proto, "__proto__"), true);
assert.equal(isComplete(proto, "toString"), false);

// Completing a day: by id, stored with a time, versioned, round-trips.
const one = markComplete(EMPTY_PROGRESS, ids[0], at);
assert.equal(isComplete(one, ids[0]), true);
assert.equal(isComplete(EMPTY_PROGRESS, ids[0]), false, "EMPTY_PROGRESS is not changed");
assert.equal(one.completed[ids[0]], "2026-12-21T07:30:00.000Z");
assert.deepEqual(parseProgress(serializeProgress(one)), one);
assert.equal(JSON.parse(serializeProgress(one)).version, PROGRESS_VERSION);
// Completing again changes nothing and keeps the first time.
assert.equal(markComplete(one, ids[0], new Date("2026-12-25T00:00:00Z")), one);
assert.equal(markComplete(one, "", at), one, "an empty id is ignored");
assert.equal(isComplete(markComplete(EMPTY_PROGRESS, ids[1], new Date(NaN)), ids[1]), true);

// A fresh reader: Day 1 is next, all seven days are listed.
const fresh = planDays(ids.slice(0, 1), 7, EMPTY_PROGRESS);
assert.equal(fresh.length, 7);
assert.deepEqual(statuses(fresh), ["next", ...Array(6).fill("upcoming")]);
assert.deepEqual(nextDay(fresh), { day: 1, sessionId: ids[0], status: "next" });
// Days not written yet have no session id.
assert.deepEqual(fresh.slice(1).map((day) => day.sessionId), Array(6).fill(null));

// Day 1 done with only Day 1 written: Day 2 is next but has no session yet.
const afterOne = planDays(ids.slice(0, 1), 7, one);
assert.deepEqual(statuses(afterOne).slice(0, 3), ["complete", "next", "upcoming"]);
assert.deepEqual(nextDay(afterOne), { day: 2, sessionId: null, status: "next" });

// Missing days (calendar time passing) never completes or skips anything:
// the next day is decided by what was completed, not by dates.
const afterOneFull = planDays(ids, 7, one);
assert.equal(nextDay(afterOneFull)?.sessionId, ids[1]);
// Praying a later day out of order still leaves the earliest gap as next.
const gap = markComplete(one, ids[2], at);
assert.deepEqual(statuses(planDays(ids, 7, gap)).slice(0, 4), [
  "complete",
  "next",
  "complete",
  "upcoming",
]);

// Keyed by id, not position: reordering or renumbering keeps Day 1 complete,
// and a corrected plan that drops an id simply ignores it.
const reordered = planDays([ids[1], ids[0]], 7, one);
assert.deepEqual(statuses(reordered).slice(0, 3), ["next", "complete", "upcoming"]);
const unknown = markComplete(EMPTY_PROGRESS, "old-session-id", at);
assert.deepEqual(statuses(planDays(ids, 7, unknown)).slice(0, 2), ["next", "upcoming"]);
assert.equal(isComplete(parseProgress(serializeProgress(unknown)), "old-session-id"), true);

// Every day complete: no next day.
const all = ids.reduce((progress, id) => markComplete(progress, id, at), EMPTY_PROGRESS);
assert.equal(nextDay(planDays(ids, 3, all)), null);
// More sessions than the stated length are still listed.
assert.equal(planDays(ids, 2, EMPTY_PROGRESS).length, 3);

// Merging only ever adds; the first copy's times win.
const merged = mergeProgress(one, markComplete(markComplete(EMPTY_PROGRESS, ids[0], new Date(0)), ids[1], at));
assert.deepEqual(Object.keys(merged.completed).sort(), [ids[0], ids[1]]);
assert.equal(merged.completed[ids[0]], one.completed[ids[0]]);

// Progress written by a newer app version is never overwritten.
assert.equal(canOverwrite(null), true);
assert.equal(canOverwrite("{corrupt"), true);
assert.equal(canOverwrite(serializeProgress(one)), true);
assert.equal(canOverwrite('{"version":2,"days":{}}'), false);

// Storage: missing, throwing (private mode, full) and corrupt storage don't throw.
function memoryStorage(initial?: string): ProgressStorage & { value: string | null } {
  return {
    value: initial ?? null,
    getItem(key) {
      return key === PROGRESS_KEY ? this.value : null;
    },
    setItem(key, value) {
      if (key === PROGRESS_KEY) this.value = value;
    },
  };
}
const broken: ProgressStorage = {
  getItem() {
    throw new Error("SecurityError");
  },
  setItem() {
    throw new Error("QuotaExceededError");
  },
};
assert.deepEqual(readProgress(null), EMPTY_PROGRESS);
assert.deepEqual(readProgress(broken), EMPTY_PROGRESS);
assert.equal(writeProgress(null, one), false);
assert.equal(writeProgress(broken, one), false);

const corrupt = memoryStorage("}{ not json");
assert.deepEqual(readProgress(corrupt), EMPTY_PROGRESS);
assert.equal(writeProgress(corrupt, one), true, "corrupt data is replaced by good data");
assert.deepEqual(readProgress(corrupt), one);

const newer = memoryStorage('{"version":2,"days":{"christmas-week-01":true}}');
assert.equal(writeProgress(newer, one), false);
assert.equal(newer.value, '{"version":2,"days":{"christmas-week-01":true}}');

console.log("progress checks passed");
