// Reads and writes progress in localStorage. Every call is guarded: storage may
// be missing, blocked (private browsing, settings), full or hold junk, and the
// app must keep working without it.
import {
  canOverwrite,
  EMPTY_PROGRESS,
  parseProgress,
  serializeProgress,
  type Progress,
} from "./progress.ts";

export const PROGRESS_KEY = "divina.progress";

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

export function readProgress(storage: ProgressStorage | null): Progress {
  if (!storage) return EMPTY_PROGRESS;
  try {
    return parseProgress(storage.getItem(PROGRESS_KEY));
  } catch {
    return EMPTY_PROGRESS;
  }
}

/** True when the progress was saved; false leaves it only in memory. */
export function writeProgress(storage: ProgressStorage | null, progress: Progress): boolean {
  if (!storage) return false;
  try {
    if (!canOverwrite(storage.getItem(PROGRESS_KEY))) return false;
    storage.setItem(PROGRESS_KEY, serializeProgress(progress));
    return true;
  } catch {
    return false;
  }
}
