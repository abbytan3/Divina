// Reading progress, saved on this device first. Pure functions only: no
// storage, no React, no imports, so `node lib/progress/progress.check.ts` can
// run them.
//
// Each plan has ONE small record of plain JSON:
//   { "version": 1, "planId": "christmas-week",
//     "completed": ["christmas-week-01"], "updatedAt": "2026-12-21T07:30:00.000Z" }
// `completed` is a set of stable session ids, kept sorted with no repeats, so
// two copies merge by union (mergeProgress) and a later sync (T34) can do the
// same. Ids, never day numbers or positions, so correcting plan content later
// cannot un-complete a day the reader has finished.

/** Bump when the record's shape changes, and teach parseProgress the old one. */
export const PROGRESS_VERSION = 1;

export type ProgressRecord = {
  version: typeof PROGRESS_VERSION;
  planId: string;
  /** Session ids completed, sorted, no repeats. */
  completed: readonly string[];
  /** When the record last changed (ISO 8601), or null if it never has. */
  updatedAt: string | null;
};

const MAX_ID_LENGTH = 200;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isId(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "" && value.length <= MAX_ID_LENGTH;
}

function isTime(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

/** Sorted with no repeats, so equal sets always look the same. */
function toSet(ids: Iterable<string>): string[] {
  return [...new Set(ids)].sort();
}

function later(first: string | null, second: string | null): string | null {
  if (first === null) return second;
  if (second === null) return first;
  return Date.parse(second) > Date.parse(first) ? second : first;
}

function readJson(raw: string | null | undefined): unknown {
  if (typeof raw !== "string" || raw === "") return undefined;
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

export function emptyProgress(planId: string): ProgressRecord {
  return { version: PROGRESS_VERSION, planId, completed: [], updatedAt: null };
}

/**
 * Turns a stored string back into this plan's record. Anything missing,
 * corrupt, for another plan or in an unknown format reads as no progress,
 * never as an error. Ids that don't make sense are dropped and the rest kept.
 */
export function parseProgress(raw: string | null | undefined, planId: string): ProgressRecord {
  const value = readJson(raw);
  if (
    !isRecord(value) ||
    value.version !== PROGRESS_VERSION ||
    value.planId !== planId ||
    !Array.isArray(value.completed)
  ) {
    return emptyProgress(planId);
  }
  return {
    version: PROGRESS_VERSION,
    planId,
    completed: toSet(value.completed.filter(isId)),
    updatedAt: isTime(value.updatedAt) ? value.updatedAt : null,
  };
}

export function serializeProgress(record: ProgressRecord): string {
  const { version, planId, completed, updatedAt } = record;
  return JSON.stringify({ version, planId, completed: toSet(completed), updatedAt });
}

/**
 * False when the stored value was written by a newer version of the app, so an
 * older cached copy of the app never overwrites a record it can't read.
 */
export function canOverwrite(raw: string | null | undefined): boolean {
  const value = readJson(raw);
  return !(
    isRecord(value) &&
    typeof value.version === "number" &&
    value.version > PROGRESS_VERSION
  );
}

export function isComplete(record: ProgressRecord, sessionId: string): boolean {
  return record.completed.includes(sessionId);
}

/**
 * Marks one session complete. Returns the same object when nothing changes
 * (already complete, or not a usable id), so callers can skip saving.
 */
export function markComplete(
  record: ProgressRecord,
  sessionId: string,
  at: Date,
): ProgressRecord {
  if (!isId(sessionId) || isComplete(record, sessionId)) return record;
  return {
    version: PROGRESS_VERSION,
    planId: record.planId,
    completed: toSet([...record.completed, sessionId]),
    updatedAt: Number.isNaN(at.getTime()) ? record.updatedAt : at.toISOString(),
  };
}

/**
 * Union of two copies of the same plan's record (this page's memory and what
 * another tab saved, or later a server copy). Progress only ever grows;
 * nothing is un-completed. A record for a different plan is ignored.
 */
export function mergeProgress(first: ProgressRecord, second: ProgressRecord): ProgressRecord {
  if (second.planId !== first.planId) return first;
  return {
    version: PROGRESS_VERSION,
    planId: first.planId,
    completed: toSet([...first.completed, ...second.completed]),
    updatedAt: later(first.updatedAt, second.updatedAt),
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
  record: ProgressRecord,
): PlanDay[] {
  const length = Math.max(Math.floor(totalDays) || 0, sessionIds.length);
  let nextFound = false;
  return Array.from({ length }, (_, index) => {
    const sessionId = sessionIds[index] ?? null;
    let status: DayStatus;
    if (sessionId !== null && isComplete(record, sessionId)) status = "complete";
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
