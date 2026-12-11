import christmasWeek from "../../content/plans/christmas-week.json";
import { textFor } from "../../lib/plans/text.ts";
import type { Plan, PlanText, Translation } from "../../lib/plans/types.ts";
import { validatePlan } from "../../lib/plans/validate.ts";

/**
 * Christmas Week runs seven days. The plan file holds only the sessions written
 * so far, so the length lives here rather than being counted from the file.
 */
export const PLAN_DAYS = 7;

/** The Christmas Week plan, checked against the plan format. */
export function loadPlan(): Plan {
  const errors = validatePlan(christmasWeek);
  if (errors.length > 0) {
    throw new Error(`christmas-week.json is not a valid plan:\n${errors.join("\n")}`);
  }
  return christmasWeek as Plan;
}

/** Text shared by both translations (opening prayer, further invitation, devotional). */
export function planText(text: PlanText): string {
  return textFor(text, "esv");
}

/** The wording for each translation, so the reader can switch without a reload. */
export function planTexts(text: PlanText): Record<Translation, string> {
  return { esv: textFor(text, "esv"), nlt: textFor(text, "nlt") };
}
