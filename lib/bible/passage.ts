// Server only. Reads ESV_API_KEY and NLT_API_KEY from process.env, so import
// it only from route handlers under app/api/. Keys are sent upstream and are
// never returned, logged or put in an error.
import { parseReference, type Reference } from "../plans/reference";
import { TRANSLATIONS, type Translation } from "../plans/types";
import { fetchEsvPassage } from "./esv";
import { PassageError } from "./errors";
import { fetchNltPassage } from "./nlt";

export type PassageResponse = {
  /** Normalised, e.g. "Luke 1:26-38". */
  reference: string;
  translation: Translation;
  /** Plain text, paragraphs separated by a blank line. */
  text: string;
  /** Copyright notice the publisher requires next to the text. */
  attribution: string;
};

export type PassageQuery = { reference: Reference; translation: Translation };

export type PassageQueryError = {
  code: "invalid_reference" | "invalid_translation";
  message: string;
};

// Wording from each publisher's permissions page. Check before launch.
const ATTRIBUTION: Record<Translation, string> = {
  esv:
    "Scripture quotations are from the ESV® Bible (The Holy Bible, English Standard Version®), © 2001 by Crossway, a publishing ministry of Good News Publishers. Used by permission. All rights reserved.",
  nlt:
    "Scripture quotations are taken from the Holy Bible, New Living Translation, copyright ©1996, 2004, 2015 by Tyndale House Foundation. Used by permission of Tyndale House Publishers, Inc., Carol Stream, Illinois 60188. All rights reserved.",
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
  const text =
    translation === "esv"
      ? await fetchEsvPassage(query, requireKey("ESV_API_KEY"))
      : await fetchNltPassage(query, requireKey("NLT_API_KEY"));

  return { reference: query, translation, text, attribution: ATTRIBUTION[translation] };
}
