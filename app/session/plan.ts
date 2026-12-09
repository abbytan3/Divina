import christmasWeek from "../../content/plans/christmas-week.json";
import { textFor } from "../../lib/plans/text.ts";
import type { Plan, PlanText, Session } from "../../lib/plans/types.ts";
import { validatePlan } from "../../lib/plans/validate.ts";

/** Day 1 of the Christmas Week plan, checked against the plan format. */
export function loadFirstSession(): Session {
  const errors = validatePlan(christmasWeek);
  if (errors.length > 0) {
    throw new Error(`christmas-week.json is not a valid plan:\n${errors.join("\n")}`);
  }
  return (christmasWeek as Plan).sessions[0];
}

/** Picks the ESV wording for now; the translation switch is a later task. */
export function planText(text: PlanText): string {
  return textFor(text, "esv");
}
