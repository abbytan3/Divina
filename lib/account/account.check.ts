// A small check of reader names and account sync, with no test framework.
// Run it with: node lib/account/account.check.ts   (Node 23.6 or later)
// It prints "account checks passed" or stops at the first failure.
import assert from "node:assert/strict";
import {
  emptyProgress,
  markComplete,
  PROGRESS_VERSION,
  serializeProgress,
  type ProgressRecord,
} from "../progress/progress.ts";
import {
  accountKey,
  displayName,
  firstName,
  MAX_NAME_LENGTH,
  nameProblem,
  normaliseName,
} from "./name.ts";
import { parseReader, serializeReader } from "./reader.ts";
import {
  accountPlans,
  hasProgress,
  LIMITS,
  mergeAccount,
  mergeRemotePlan,
  parseSyncRequest,
  readAccount,
  remotePlanId,
  type Account,
} from "./sync.ts";

const PLAN = "christmas-week";
const at = new Date("2026-12-21T07:30:00Z");
const ids = ["christmas-week-01", "christmas-week-02", "christmas-week-03"];
const record = (completed: string[], updatedAt: string | null = null, planId = PLAN): ProgressRecord => ({
  version: PROGRESS_VERSION,
  planId,
  completed,
  updatedAt,
});
const plain = (progress: ProgressRecord) => JSON.parse(serializeProgress(progress));

// --- Names -----------------------------------------------------------------

// Same full name in any spacing or case is the same account; a different
// surname is a different one.
assert.equal(normaliseName("Ben Smith"), "ben smith");
assert.equal(normaliseName("  ben   smith "), "ben smith");
assert.equal(normaliseName("BEN\tSMITH\n"), "ben smith");
assert.equal(accountKey("Ben Smith"), accountKey("ben  smith "));
assert.notEqual(accountKey("Ben Smith"), accountKey("Ben Lee"));
assert.equal(accountKey("Ben Smith"), "divina:reader:ben smith");
// é typed as one character or as e + accent is the same name.
assert.equal(normaliseName("Renée Lo"), normaliseName("Renée Lo"));

// Greeted by the first word, as typed.
assert.equal(displayName("  Mary   Ann Smith "), "Mary Ann Smith");
assert.equal(firstName("  Ben Smith "), "Ben");
assert.equal(firstName("Ben"), "Ben");
assert.equal(firstName("ben smith"), "ben");

// Names that can't be used get a message; good ones get null.
assert.equal(nameProblem("Ben Smith"), null);
assert.equal(nameProblem("Zoë O'Brien-Lee"), null);
assert.equal(nameProblem("李小龙"), null);
for (const bad of [undefined, null, 42, "", "   ", "12345", "--", "Ben\u0000Smith", "x".repeat(MAX_NAME_LENGTH + 1)]) {
  assert.notEqual(nameProblem(bad), null, `name ${JSON.stringify(bad)}`);
}
assert.equal(nameProblem(` ${"x".repeat(MAX_NAME_LENGTH)} `), null, "outer spaces don't count");

// The device's reader record round-trips; junk reads as no reader.
assert.deepEqual(parseReader(serializeReader({ name: " Ben  Smith", linked: true })), {
  name: "Ben Smith",
  linked: true,
});
assert.deepEqual(parseReader('{"version":1,"name":"Ben Smith"}'), { name: "Ben Smith", linked: false });
for (const raw of [null, "", "{", "[]", '{"version":2,"name":"Ben"}', '{"version":1,"name":""}', '{"version":1}']) {
  assert.equal(parseReader(raw), null, `reader ${String(raw)}`);
}

// --- Request checks --------------------------------------------------------

const good = { name: "Ben Smith", confirm: false, plans: [plain(record([ids[1], ids[0], ids[1]]))] };
const parsed = parseSyncRequest(good);
assert.ok(parsed.ok);
assert.deepEqual(parsed.value.plans, [record([ids[0], ids[1]])], "ids sorted, repeats removed");
assert.deepEqual(parseSyncRequest({ ...good, plans: [] }).ok, true, "no plans is fine");

function rejects(body: unknown, code: string) {
  const result = parseSyncRequest(body);
  assert.equal(result.ok, false, `expected ${code}`);
  if (!result.ok) {
    assert.equal(result.error.code, code);
    assert.ok(result.error.message.length > 0);
  }
}
rejects(null, "bad_body");
rejects([], "bad_body");
rejects({ ...good, name: "" }, "bad_name");
rejects({ ...good, name: "x".repeat(MAX_NAME_LENGTH + 1) }, "bad_name");
rejects({ ...good, confirm: "yes" }, "bad_confirm");
rejects({ ...good, plans: {} }, "bad_plans");
rejects({ ...good, plans: Array(LIMITS.plansPerRequest + 1).fill(plain(record([]))) }, "too_many_plans");
rejects({ ...good, plans: ["x"] }, "bad_plan");
rejects({ ...good, plans: [{ ...plain(record([])), version: 2 }] }, "bad_version");
rejects({ ...good, plans: [plain(record([], null, "../etc"))] }, "bad_plan_id");
rejects({ ...good, plans: [plain(record([], null, "x".repeat(LIMITS.planIdLength + 1)))] }, "bad_plan_id");
rejects({ ...good, plans: [{ ...plain(record([])), completed: "a" }] }, "bad_completed");
rejects(
  { ...good, plans: [plain(record(Array.from({ length: LIMITS.completedPerPlan + 1 }, (_, i) => `s-${i}`)))] },
  "too_many_sessions",
);
rejects({ ...good, plans: [{ ...plain(record([])), completed: [""] }] }, "bad_session_id");
rejects({ ...good, plans: [{ ...plain(record([])), completed: [7] }] }, "bad_session_id");
rejects({ ...good, plans: [{ ...plain(record([])), completed: ["x".repeat(201)] }] }, "bad_session_id");
rejects({ ...good, plans: [{ ...plain(record([])), updatedAt: "soon" }] }, "bad_updated_at");
rejects({ ...good, plans: [plain(record([])), plain(record([ids[0]]))] }, "repeated_plan");

// --- Stored accounts -------------------------------------------------------

assert.deepEqual(readAccount(null), { kind: "none" });
assert.deepEqual(readAccount("not json"), { kind: "none" });
assert.deepEqual(readAccount('{"version":1,"plans":[]}'), { kind: "none" });
assert.deepEqual(readAccount('{"version":2,"plans":{}}'), { kind: "newer" });
assert.deepEqual(
  readAccount(JSON.stringify({ version: 1, plans: { [PLAN]: plain(record([ids[0]])), "bad id!": {} } })),
  { kind: "ok", account: { version: 1, plans: { [PLAN]: plain(record([ids[0]])) } } },
  "plan ids that make no sense are dropped",
);

// --- Merging ---------------------------------------------------------------

const account = (plans: Record<string, unknown>): Account => ({ version: 1, plans });
function merged(stored: Account | null, incoming: ProgressRecord[]) {
  const result = mergeAccount(stored, incoming);
  assert.ok(result.ok);
  return result;
}

// A device with nothing done creates nothing, and asks nothing.
assert.equal(merged(null, []).changed, false);
assert.equal(merged(null, [record([])]).changed, false);
assert.deepEqual(merged(null, [record([])]).account.plans, {});
assert.equal(hasProgress(null), false);
assert.equal(hasProgress(account({ [PLAN]: plain(record([])) })), false);

// Phone A finishes Day 1: the account is created with it.
const dayOne = markComplete(emptyProgress(PLAN), ids[0], at);
const afterA = merged(null, [dayOne]);
assert.equal(afterA.changed, true);
assert.deepEqual(afterA.account.plans[PLAN], plain(dayOne));
assert.equal(hasProgress(afterA.account), true);

// Phone B with nothing done gets Day 1 back, and saving it again changes nothing.
const afterB = merged(afterA.account, [record([])]);
assert.equal(afterB.changed, false);
assert.deepEqual(accountPlans(afterB.account), [plain(dayOne)]);
assert.deepEqual(mergeRemotePlan(emptyProgress(PLAN), accountPlans(afterB.account)[0]), dayOne);

// Union: B did Day 2 offline, A had Day 1 and Day 3. Nothing is lost, in either order.
const fromB = record([ids[1]], "2026-12-22T07:30:00.000Z");
const fromA = record([ids[0], ids[2]], "2026-12-23T07:30:00.000Z");
const both = merged(merged(afterA.account, [fromB]).account, [fromA]).account;
assert.deepEqual(both.plans[PLAN], plain(record(ids, "2026-12-23T07:30:00.000Z")));
assert.deepEqual(merged(merged(afterA.account, [fromA]).account, [fromB]).account, both);

// Syncing never un-completes a day: a device that sends less (or nothing) for
// the plan leaves the account as it is.
assert.equal(merged(both, [record([ids[0]])]).changed, false);
assert.deepEqual(merged(both, [record([])]).account, both);
assert.deepEqual(
  mergeRemotePlan(record(ids), plain(record([ids[0]]))),
  record(ids),
  "the device keeps days the server lacks",
);

// Other plans are left alone; a second plan is added beside the first.
const advent = markComplete(emptyProgress("advent"), "advent-01", at);
const twoPlans = merged(both, [advent]).account;
assert.deepEqual(Object.keys(twoPlans.plans).sort(), ["advent", PLAN]);
assert.deepEqual(twoPlans.plans[PLAN], both.plans[PLAN]);

// A plan record written by a newer schema version is never overwritten, and
// still counts as progress; the device ignores it rather than reading it wrongly.
const newerPlan = { version: 2, planId: PLAN, days: { [ids[0]]: true } };
const keptNewer = merged(account({ [PLAN]: newerPlan }), [record(ids)]);
assert.equal(keptNewer.changed, false);
assert.deepEqual(keptNewer.account.plans[PLAN], newerPlan);
assert.equal(hasProgress(account({ [PLAN]: newerPlan })), true);
assert.deepEqual(mergeRemotePlan(dayOne, newerPlan), dayOne);

// Junk from the server changes nothing on the device.
for (const junk of [null, "x", [], {}, { planId: "advent", completed: ids }, { ...plain(record(ids)), version: 9 }]) {
  assert.deepEqual(mergeRemotePlan(dayOne, junk), dayOne, `remote ${JSON.stringify(junk)}`);
}
assert.equal(remotePlanId(plain(dayOne)), PLAN);
assert.equal(remotePlanId({ planId: "../x" }), null);
assert.equal(remotePlanId(null), null);

// An account can't grow without limit.
const full = account(
  Object.fromEntries(
    Array.from({ length: LIMITS.plansPerAccount }, (_, i) => [`plan-${i}`, plain(record(["a"], null, `plan-${i}`))]),
  ),
);
const tooMany = mergeAccount(full, [record(["a"], null, "one-more")]);
assert.equal(tooMany.ok, false);
assert.equal(merged(full, [record(["b"], null, "plan-0")]).changed, true, "existing plans still sync");

console.log("account checks passed");
