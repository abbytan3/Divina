// Syncing a reader's progress with their account. Pure functions only (no
// fetch, no storage), shared by the route handler and the node check.
//
// The account is ONE small record per reader, stored as JSON under
// accountKey(name):
//   { "version": 1, "plans": { "christmas-week": <T16 progress record> } }
// Each plan's record is exactly T16's device record, so syncing is the same
// union merge the device already uses: a completed day is never
// un-completed, and a record written by a newer schema version is kept as is.
import {
  canOverwrite,
  emptyProgress,
  mergeProgress,
  parseProgress,
  PROGRESS_VERSION,
  serializeProgress,
  type ProgressRecord,
} from "../progress/progress.ts";
import { nameProblem } from "./name.ts";

export const ACCOUNT_VERSION = 1;

export const LIMITS = {
  /** Bytes of request body. */
  body: 64_000,
  /** Plan records in one request. */
  plansPerRequest: 20,
  /** Plans kept in one account. */
  plansPerAccount: 50,
  /** Completed session ids in one plan record. */
  completedPerPlan: 500,
  planIdLength: 100,
  sessionIdLength: 200,
} as const;

export type Account = {
  version: typeof ACCOUNT_VERSION;
  /** Plan id → that plan's progress record, kept as stored. */
  plans: Record<string, unknown>;
};

/** What the database held for a name. */
export type StoredAccount =
  | { kind: "none" }
  | { kind: "newer" }
  | { kind: "ok"; account: Account };

export type SyncRequest = {
  name: string;
  /**
   * False until the reader has said yes to "Welcome back" on this device (or
   * the server had nothing for the name). With false, an account that already
   * has progress is not changed and the answer is "exists".
   */
  confirm: boolean;
  plans: ProgressRecord[];
};

export type SyncError = { code: string; message: string };

type Parsed<T> = { ok: true; value: T } | { ok: false; error: SyncError };

function fail(code: string, message: string): { ok: false; error: SyncError } {
  return { ok: false, error: { code, message } };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const PLAN_ID = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

export function isPlanId(value: unknown): value is string {
  return typeof value === "string" && value.length <= LIMITS.planIdLength && PLAN_ID.test(value);
}

function isSessionId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.trim() !== "" &&
    value.length <= LIMITS.sessionIdLength &&
    !/\p{Cc}/u.test(value)
  );
}

function parsePlan(value: unknown, index: number): Parsed<ProgressRecord> {
  const where = `plans[${index}]`;
  if (!isObject(value)) return fail("bad_plan", `${where} must be a progress record.`);
  if (value.version !== PROGRESS_VERSION) {
    return fail("bad_version", `${where}.version must be ${PROGRESS_VERSION}.`);
  }
  if (!isPlanId(value.planId)) {
    return fail("bad_plan_id", `${where}.planId must be a plan id of up to ${LIMITS.planIdLength} letters, digits, dots, dashes or underscores.`);
  }
  if (!Array.isArray(value.completed)) {
    return fail("bad_completed", `${where}.completed must be a list of session ids.`);
  }
  if (value.completed.length > LIMITS.completedPerPlan) {
    return fail("too_many_sessions", `${where}.completed may hold at most ${LIMITS.completedPerPlan} session ids.`);
  }
  if (!value.completed.every(isSessionId)) {
    return fail("bad_session_id", `${where}.completed holds an id that is empty, too long or not text.`);
  }
  if (
    value.updatedAt !== null &&
    (typeof value.updatedAt !== "string" || Number.isNaN(Date.parse(value.updatedAt)))
  ) {
    return fail("bad_updated_at", `${where}.updatedAt must be an ISO time or null.`);
  }
  // parseProgress puts the ids in canonical order without repeats.
  return { ok: true, value: parseProgress(JSON.stringify(value), value.planId) };
}

/** Checks a request body (already JSON-parsed) and returns it tidied. */
export function parseSyncRequest(body: unknown): Parsed<SyncRequest> {
  if (!isObject(body)) return fail("bad_body", "The body must be a JSON object.");
  const problem = nameProblem(body.name);
  if (problem !== null) return fail("bad_name", problem);
  if (typeof body.confirm !== "boolean") {
    return fail("bad_confirm", "confirm must be true or false.");
  }
  if (!Array.isArray(body.plans)) return fail("bad_plans", "plans must be a list.");
  if (body.plans.length > LIMITS.plansPerRequest) {
    return fail("too_many_plans", `plans may hold at most ${LIMITS.plansPerRequest} records.`);
  }
  const plans: ProgressRecord[] = [];
  const seen = new Set<string>();
  for (const [index, value] of body.plans.entries()) {
    const plan = parsePlan(value, index);
    if (!plan.ok) return plan;
    if (seen.has(plan.value.planId)) {
      return fail("repeated_plan", `plans holds "${plan.value.planId}" more than once.`);
    }
    seen.add(plan.value.planId);
    plans.push(plan.value);
  }
  return { ok: true, value: { name: body.name as string, confirm: body.confirm, plans } };
}

/**
 * Reads what the database holds. Corrupt data reads as no account, so the
 * devices' copies (which are re-sent on every sync) rebuild it. An account
 * written by a newer version is reported so it is never overwritten.
 */
export function readAccount(raw: unknown): StoredAccount {
  if (typeof raw !== "string" || raw === "") return { kind: "none" };
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return { kind: "none" };
  }
  if (!isObject(value)) return { kind: "none" };
  if (typeof value.version === "number" && value.version > ACCOUNT_VERSION) {
    return { kind: "newer" };
  }
  if (value.version !== ACCOUNT_VERSION || !isObject(value.plans)) return { kind: "none" };
  const plans: Record<string, unknown> = {};
  for (const [planId, plan] of Object.entries(value.plans)) {
    if (isPlanId(planId)) plans[planId] = plan;
  }
  return { kind: "ok", account: { version: ACCOUNT_VERSION, plans } };
}

/** True when a plan record was written by a newer schema version. */
function isNewerPlan(plan: unknown): boolean {
  return !canOverwrite(JSON.stringify(plan));
}

/** This plan's record as this version reads it (empty if unreadable). */
function readPlan(account: Account, planId: string): ProgressRecord {
  const stored = account.plans[planId];
  return stored === undefined ? emptyProgress(planId) : parseProgress(JSON.stringify(stored), planId);
}

/**
 * True when the account holds any completed day (or a plan record too new to
 * read, which counts, to be safe). An account with nothing completed does not
 * ask "Welcome back".
 */
export function hasProgress(account: Account | null): boolean {
  if (account === null) return false;
  return Object.entries(account.plans).some(
    ([planId, plan]) => isNewerPlan(plan) || readPlan(account, planId).completed.length > 0,
  );
}

export type MergeResult =
  | { ok: true; account: Account; changed: boolean }
  | { ok: false; error: SyncError };

/**
 * Union of the stored account and a device's records, plan by plan. Never
 * removes a completed day, never touches a plan record from a newer version,
 * and leaves other plans as they were. `changed` is false when there is
 * nothing new to save, so a device with no progress creates no record.
 */
export function mergeAccount(stored: Account | null, incoming: readonly ProgressRecord[]): MergeResult {
  const plans: Record<string, unknown> = { ...(stored?.plans ?? {}) };
  const account: Account = { version: ACCOUNT_VERSION, plans };
  let changed = false;
  for (const record of incoming) {
    const before = plans[record.planId];
    if (before !== undefined && isNewerPlan(before)) continue;
    const merged = mergeProgress(readPlan(account, record.planId), record);
    if (before === undefined && merged.completed.length === 0) continue;
    const serialized = serializeProgress(merged);
    if (before !== undefined && JSON.stringify(before) === serialized) continue;
    plans[record.planId] = JSON.parse(serialized);
    changed = true;
  }
  if (Object.keys(plans).length > LIMITS.plansPerAccount) {
    return fail("too_many_plans", `An account may hold at most ${LIMITS.plansPerAccount} plans.`);
  }
  return { ok: true, account, changed };
}

/** The plan records to send back to the device: every plan, as stored. */
export function accountPlans(account: Account | null): unknown[] {
  return account === null ? [] : Object.values(account.plans);
}

/**
 * Merges one plan record from the server into the device's copy. Anything the
 * device can't read (a newer version, junk) changes nothing.
 */
export function mergeRemotePlan(local: ProgressRecord, remote: unknown): ProgressRecord {
  if (!isObject(remote) || remote.planId !== local.planId) return local;
  return mergeProgress(local, parseProgress(JSON.stringify(remote), local.planId));
}

/** The plan id a server record belongs to, or null if it has none. */
export function remotePlanId(remote: unknown): string | null {
  return isObject(remote) && isPlanId(remote.planId) ? remote.planId : null;
}
