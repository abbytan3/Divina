import { TRANSLATIONS, type Translation } from "../../lib/plans/types";

export const DEFAULT_TRANSLATION: Translation = "esv";

/** Labels shown to readers. Only the two translations the app offers. */
export const SHORT_NAME: Record<Translation, string> = { esv: "ESV", nlt: "NLT" };

/** Reads the `t` query value. Anything else, including a missing value, is ESV. */
export function readTranslation(value: string | string[] | undefined): Translation {
  const first = Array.isArray(value) ? value[0] : value;
  return (TRANSLATIONS as readonly string[]).includes(first ?? "")
    ? (first as Translation)
    : DEFAULT_TRANSLATION;
}

/** Adds `?t=nlt` to a path. ESV is the default, so it has no query. */
export function withTranslation(path: string, translation: Translation): string {
  return translation === DEFAULT_TRANSLATION ? path : `${path}?t=${translation}`;
}
