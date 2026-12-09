import type { PlanText, Translation } from "./types.ts";

/** The text to show a reader who chose this translation. */
export function textFor(text: PlanText, translation: Translation): string {
  return typeof text === "string" ? text : text[translation];
}
