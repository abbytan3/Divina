// Server only. Reads ESV_API_KEY and NLT_API_KEY from process.env, so import
// it only from route handlers under app/api/. Keys are sent upstream and are
// never returned, logged or put in an error.
import { parseReference, type Reference } from "../plans/reference";
import { TRANSLATIONS, type Translation } from "../plans/types";
import { SHORT_NOTICE } from "./attribution";
import { fetchEsvPassage } from "./esv";
import { PassageError } from "./errors";
import { fetchNltPassage } from "./nlt";
import { stripVerseNumbers } from "./text";

export type PassageResponse = {
  /** Normalised, e.g. "Luke 1:26-38". */
  reference: string;
  translation: Translation;
  /** Plain text, paragraphs separated by a blank line. No verse numbers. */
  text: string;
  /** The same text with "[26]" before each verse, for readers who show verse numbers. */
  numberedText: string;
  /**
   * The short credit to show with the text: "ESV" or "NLT". Pages also link to
   * the full notice on /bible/copyright/<translation> (and to www.esv.org for ESV).
   */
  attribution: string;
};

export type PassageQuery = { reference: Reference; translation: Translation };

export type PassageQueryError = {
  code: "invalid_reference" | "invalid_translation";
  message: string;
};

const MAX_REFERENCE_LENGTH = 100;

function isTranslation(value: string): value is Translation {
  return (TRANSLATIONS as readonly string[]).includes(value);
}

/** Checks the query string. Returns a fixed message, never the input back. */
export function parsePassageQuery(
  params: URLSearchParams,
): { ok: true; query: PassageQuery } | { ok: false; error: PassageQueryError } {
  const referenceInput = (params.get("reference") ?? "").trim();
  const reference =
    referenceInput.length > 0 && referenceInput.length <= MAX_REFERENCE_LENGTH
      ? parseReference(referenceInput)
      : null;
  if (!reference) {
    return {
      ok: false,
      error: {
        code: "invalid_reference",
        message: 'reference must be a Bible passage such as "Luke 1:26-38".',
      },
    };
  }

  const translation = params.get("translation") ?? "";
  if (!isTranslation(translation)) {
    return {
      ok: false,
      error: {
        code: "invalid_translation",
        message: 'translation must be "esv" or "nlt".',
      },
    };
  }

  return { ok: true, query: { reference, translation } };
}

/** Builds the reference the upstream APIs expect, from the parsed form. */
export function formatReference(reference: Reference): string {
  const { book, chapter, verse, endChapter } = reference;
  if (verse === undefined) return `${book} ${chapter}`;

  const endVerse = reference.endVerse ?? verse;
  const start = `${chapter}:${verse}`;
  if (endChapter === chapter && endVerse === verse) return `${book} ${start}`;

  const end = endChapter === chapter ? `${endVerse}` : `${endChapter}:${endVerse}`;
  return `${book} ${start}-${end}`;
}

function requireKey(name: "ESV_API_KEY" | "NLT_API_KEY"): string {
  const key = process.env[name]?.trim();
  if (!key) throw new PassageError("not_configured");
  return key;
}

/**
 * Fetches the passage from the chosen translation's API. Throws PassageError
 * with a fixed code if the key is missing or the upstream call fails.
 */
export async function getPassage({
  reference,
  translation,
}: PassageQuery): Promise<PassageResponse> {
  const query = formatReference(reference);
  const numberedText =
    translation === "esv"
      ? await fetchEsvPassage(query, requireKey("ESV_API_KEY"))
      : await fetchNltPassage(query, requireKey("NLT_API_KEY"));

  return {
    reference: query,
    translation,
    text: stripVerseNumbers(numberedText),
    numberedText,
    attribution: SHORT_NOTICE[translation],
  };
}
