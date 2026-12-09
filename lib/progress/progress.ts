// Reading progress kept on this device. Pure functions only: no storage, no
// React, no imports, so `node lib/progress/progress.check.ts` can run them.
//
// Completed days are keyed by the stable session id ("christmas-week-01"),
// never by day number or position in the plan, so correcting or reordering
// plan content later cannot un-complete a day the reader has finished.

/** Bump when the stored shape changes, and teach parseProgress the old one. */
export const PROGRESS_VERSION = 1;

export type Progress = {
  version: typeof PROGRESS_VERSION;
  /** Session id -> when it was first completed (ISO 8601). */
  completed: Readonly<Record<string, string>>;
};

export const EMPTY_PROGRESS: Progress = Object.freeze({
  version: PROGRESS_VERSION,
  completed: Object.freeze({}),
});

const MAX_ID_LENGTH = 200;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isSessionId(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "" && value.length <= MAX_ID_LENGTH;
}

function readJson(raw: string | null | undefined): unknown {
  if (typeof raw !== "string" || raw === "") return undefined;
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

/**
 * Turns the stored string back into progress. Anything missing, corrupt or in
 * an unknown format reads as no progress, never as an error. Entries that
 * don't make sense are dropped and the rest are kept.
 */
export function parseProgress(raw: string | null | undefined): Progress {
  const value = readJson(raw);
  if (!isRecord(value) || value.version !== PROGRESS_VERSION) return EMPTY_PROGRESS;
  if (!isRecord(value.completed)) return EMPTY_PROGRESS;

  // Object.fromEntries defines own properties, so a "__proto__" key is inert.
  const completed = Object.fromEntries(
    Object.entries(value.completed).filter(
      ([id, at]) => isSessionId(id) && typeof at === "string",
    ),
  ) as Record<string, string>;
  return { version: PROGRESS_VERSION, completed };
}

export function serializeProgress(progress: Progress): string {
  return JSON.stringify({ version: PROGRESS_VERSION, completed: progress.completed });
}

/**
 * False when the stored value was written by a newer version of the app, so an
 * older cached copy of the app never overwrites progress it can't read.
 */
export function canOverwrite(raw: string | null | undefined): boolean {
  const value = readJson(raw);
  return !(
    isRecord(value) &&
    typeof value.version === "number" &&
    value.version > PROGRESS_VERSION
  );
}

export function isComplete(progress: Progress, sessionId: string): boolean {
  return Object.hasOwn(progress.completed, sessionId);
}

/**
 * Marks one session complete. Returns the same object when nothing changes
 * (already complete, or not a usable id), so callers can skip saving.
 */
export function markComplete(progress: Progress, sessionId: string, at: Date): Progress {
  if (!isSessionId(sessionId) || isComplete(progress, sessionId)) return progress;
  const time = Number.isNaN(at.getTime()) ? new Date(0) : at;
  return {
    version: PROGRESS_VERSION,
    completed: Object.fromEntries([
      ...Object.entries(progress.completed),
      [sessionId, time.toISOString()],
    ]),
  };
}

/**
 * Everything complete in either copy, e.g. this page's memory and what another
 * tab saved meanwhile. Progress only ever grows; nothing is un-completed.
 */
export function mergeProgress(first: Progress, second: Progress): Progress {
  return {
    version: PROGRESS_VERSION,
    completed: Object.fromEntries([
      ...Object.entries(second.completed),
      ...Object.entries(first.completed),
    ]),
  };
}

export type DayStatus = "complete" | "next" | "upcoming";

export type PlanDay = {
  /** 1-based. */
  day: number;
  /** Null for a day whose session hasn't been written yet. */
  sessionId: string | null;
  status: DayStatus;
};

/**
 * One entry per day of the plan. `sessionIds` are in reading order; the plan
 * may hold fewer sessions than `totalDays` while it is being written.
 *
 * The next day is the first day not completed, whatever the calendar says: a
 * missed day never completes anything and never moves the reader ahead.
 */
export function planDays(
  sessionIds: readonly string[],
  totalDays: number,
  progress: Progress,
): PlanDay[] {
  const length = Math.max(Math.floor(totalDays) || 0, sessionIds.length);
  let nextFound = false;
  return Array.from({ length }, (_, index) => {
    const sessionId = sessionIds[index] ?? null;
    let status: DayStatus;
    if (sessionId !== null && isComplete(progress, sessionId)) status = "complete";
    else if (!nextFound) {
      status = "next";
      nextFound = true;
    } else status = "upcoming";
    return { day: index + 1, sessionId, status };
  });
}

/** The reader's next day, or null when every day is complete. */
export function nextDay(days: readonly PlanDay[]): PlanDay | null {
  return days.find((day) => day.status === "next") ?? null;
}
