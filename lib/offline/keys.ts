// Cache names and keys shared by the download routine (in the page) and the
// service worker (app/sw.ts). Keep this file small and free of browser-only
// globals, because the service worker bundle and `node` both import it.
import { parseReference, type Reference } from "../plans/reference.ts";

/**
 * Downloaded passages live here and nowhere else. The name is not one Serwist
 * manages (precache cleanup only deletes names containing "-precache-", and
 * expiration only touches caches it was given), so it survives service worker
 * updates. Change the version only with a migration that moves or drops data.
 */
export const PASSAGE_CACHE = "divina-passages-v1";

/** The service worker's old ad-hoc `/api/*` cache from Serwist's defaultCache. */
export const LEGACY_API_CACHE = "apis";

export const OFFLINE_TRANSLATIONS = ["esv", "nlt"] as const;
export type OfflineTranslation = (typeof OFFLINE_TRANSLATIONS)[number];

const PASSAGE_PATH = "/api/passage";

/**
 * The reference in the one form the server answers with, e.g. "Psalms 103:17"
 * for "Psalm 103:17". Mirrors formatReference in lib/bible/passage.ts (which is
 * server-only); offline.check.ts keeps the two in step.
 */
export function formatCanonical(reference: Reference): string {
  const { book, chapter, verse, endChapter } = reference;
  if (verse === undefined) return `${book} ${chapter}`;
  const endVerse = reference.endVerse ?? verse;
  const start = `${chapter}:${verse}`;
  if (endChapter === chapter && endVerse === verse) return `${book} ${start}`;
  const end = endChapter === chapter ? `${endVerse}` : `${endChapter}:${endVerse}`;
  return `${book} ${start}-${end}`;
}

/** Null if the string is not a reference parseReference accepts. */
export function canonicalReference(input: string): string | null {
  const trimmed = input.trim();
  if (trimmed === "" || trimmed.length > 100) return null;
  const parsed = parseReference(trimmed);
  return parsed ? formatCanonical(parsed) : null;
}

function isOfflineTranslation(value: string): value is OfflineTranslation {
  return (OFFLINE_TRANSLATIONS as readonly string[]).includes(value);
}

/**
 * The cache key (a path with a fixed query order) for one passage in one
 * translation, or null if the reference does not parse.
 */
export function passageKey(reference: string, translation: OfflineTranslation): string | null {
  const canonical = canonicalReference(reference);
  if (!canonical) return null;
  const query = new URLSearchParams({ reference: canonical, translation });
  return `${PASSAGE_PATH}?${query}`;
}

/**
 * Turns any `/api/passage` request URL into its cache key, so parameter order,
 * extra spaces, "Psalm"/"Psalms" and encoding differences all find the same
 * entry. Null for other paths, unknown translations (WEB included) and bad
 * references.
 */
export function normalisePassageUrl(url: URL | string, base = "http://localhost"): string | null {
  let parsed: URL;
  try {
    parsed = typeof url === "string" ? new URL(url, base) : url;
  } catch {
    return null;
  }
  if (parsed.pathname !== PASSAGE_PATH) return null;
  const translation = parsed.searchParams.get("translation") ?? "";
  if (!isOfflineTranslation(translation)) return null;
  return passageKey(parsed.searchParams.get("reference") ?? "", translation);
}

/** The reverse of passageKey, for reading what is stored. */
export function parsePassageKey(
  url: string,
  base = "http://localhost",
): { reference: string; translation: OfflineTranslation } | null {
  const key = normalisePassageUrl(url, base);
  if (!key) return null;
  const params = new URL(key, base).searchParams;
  return {
    reference: params.get("reference") ?? "",
    translation: params.get("translation") as OfflineTranslation,
  };
}
