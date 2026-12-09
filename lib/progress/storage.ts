// Reads and writes each plan's progress record in localStorage. Every call is
// guarded: storage may be missing, blocked (private browsing, settings), full
// or hold junk, and the app must keep working without it.
import {
  canOverwrite,
  emptyProgress,
  parseProgress,
  serializeProgress,
  type ProgressRecord,
} from "./progress.ts";

const KEY_PREFIX = "divina.progress.";

/** One key per plan, e.g. "divina.progress.christmas-week". */
export function progressKey(planId: string): string {
  return `${KEY_PREFIX}${planId}`;
}

export function isProgressKey(key: string): boolean {
  return key.startsWith(KEY_PREFIX);
}

export type ProgressStorage = Pick<Storage, "getItem" | "setItem">;

/** The browser's localStorage, or null where there is none or it is blocked. */
export function browserStorage(): ProgressStorage | null {
  try {
    // Even reading window.localStorage can throw a SecurityError.
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function readProgress(storage: ProgressStorage | null, planId: string): ProgressRecord {
  if (!storage) return emptyProgress(planId);
  try {
    return parseProgress(storage.getItem(progressKey(planId)), planId);
  } catch {
    return emptyProgress(planId);
  }
}

/** True when the record was saved; false leaves it only in memory. */
export function writeProgress(storage: ProgressStorage | null, record: ProgressRecord): boolean {
  if (!storage) return false;
  const key = progressKey(record.planId);
  try {
    if (!canOverwrite(storage.getItem(key))) return false;
    storage.setItem(key, serializeProgress(record));
    return true;
  } catch {
    return false;
  }
}
