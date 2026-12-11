import { loadPlan, PLAN_DAYS, planText } from "../session/plan";

/** One day of a plan, ready to show: text already picked for the translation. */
export type DayContent = {
  /** The stable session id, e.g. "christmas-week-01". Progress is keyed by it. */
  id: string;
  day: number;
  /** e.g. "Mon 21 Dec", worked out on the server so it never differs on the device. */
  dateLabel: string;
  sceneTitle: string;
  reference: string;
  /** Null until the plan has a devotional for this day. */
  devotional: string | null;
  openingPrayer: string;
  meditationPrompt: string;
  closingPrayer: string;
  furtherInvitation: string;
};

export type PlanContent = {
  id: string;
  title: string;
  totalDays: number;
  /** In reading order; may be fewer than totalDays while the plan is written. */
  days: DayContent[];
};

const DATE_LABEL = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

function dateLabel(date: string): string {
  return DATE_LABEL.format(new Date(`${date}T00:00:00Z`)).replace(",", "");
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
      dateLabel: dateLabel(session.date),
      sceneTitle: session.sceneTitle,
      reference: session.passage,
      devotional: session.devotional === undefined ? null : planText(session.devotional),
      openingPrayer: planText(session.openingPrayer),
      meditationPrompt: planText(session.meditationPrompt),
      closingPrayer: planText(session.closingPrayer),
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
