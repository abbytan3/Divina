import type { Translation } from "../../lib/plans/types";
import { loadPlan, PLAN_DAYS, planText, planTexts } from "../session/plan";

/** One day of a plan, ready to show: text already picked for the translation. */
export type DayContent = {
  /** The stable session id, e.g. "christmas-week-01". Progress is keyed by it. */
  id: string;
  day: number;
  /** e.g. "Friday". Worked out on the server so it never differs on the device. */
  weekday: string;
  /** e.g. "25th Dec". */
  shortDate: string;
  /** e.g. "Friday 25th Dec". */
  dateLabel: string;
  sceneTitle: string;
  reference: string;
  /** Null until the plan has a devotional for this day. */
  devotional: string | null;
  openingPrayer: string;
  /** One wording per translation; the reader picks which to show. */
  meditationPrompt: Record<Translation, string>;
  /** Null when the day has no optional notes. */
  optionalNotes: Record<Translation, string> | null;
  /** The day's linked verses as the plan file lists them, e.g. "Isaiah 7:14". */
  linkedVerses: string[];
  closingPrayer: Record<Translation, string>;
  furtherInvitation: string;
};

export type PlanContent = {
  id: string;
  title: string;
  totalDays: number;
  /** In reading order; may be fewer than totalDays while the plan is written. */
  days: DayContent[];
};

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** 1st, 2nd, 3rd, 4th, 11th, 12th, 13th, 21st, 22nd, 23rd, 31st… */
export function ordinal(day: number): string {
  const lastTwo = day % 100;
  if (lastTwo >= 11 && lastTwo <= 13) return `${day}th`;
  const suffix = ["th", "st", "nd", "rd"][day % 10] ?? "th";
  return `${day}${suffix}`;
}

/**
 * Reads a plan date (YYYY-MM-DD, already checked by validatePlan) as a
 * calendar day. Worked out in UTC from the numbers themselves, so no time zone
 * can move it to the day before or after.
 */
export function describeDate(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  const weekday = WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
  const shortDate = `${ordinal(day)} ${MONTHS[month - 1]}`;
  return { weekday, shortDate, dateLabel: `${weekday} ${shortDate}` };
}

/** The ids of every plan with a plan page. Only Christmas Week for now. */
export function planIds(): string[] {
  return [loadPlan().id];
}

/** The plan with this id, or null when there is none. */
export function findPlan(planId: string): PlanContent | null {
  const plan = loadPlan();
  if (plan.id !== planId) return null;
  return {
    id: plan.id,
    title: plan.title,
    totalDays: PLAN_DAYS,
    days: plan.sessions.map((session) => ({
      id: session.id,
      day: session.day,
      ...describeDate(session.date),
      sceneTitle: session.sceneTitle,
      reference: session.passage,
      devotional: session.devotional === undefined ? null : planText(session.devotional),
      openingPrayer: planText(session.openingPrayer),
      meditationPrompt: planTexts(session.meditationPrompt),
      optionalNotes: session.optionalNotes === undefined ? null : planTexts(session.optionalNotes),
      linkedVerses: [...session.linkedVerses],
      closingPrayer: planTexts(session.closingPrayer),
      furtherInvitation: planText(session.furtherInvitation),
    })),
  };
}

/** The sections of each day, in reading order, as the plan page lists them. */
export const DAY_SECTIONS = [
  "Devotional thought",
  "Read",
  "Meditate",
  "Pray",
  "Rest",
] as const;
