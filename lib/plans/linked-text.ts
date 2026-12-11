// Finds Bible references in a session's text so the reader can tap them.
// Pure logic, no React, so the node check can run it directly.
import { parseReference, type Reference } from "./reference.ts";

export type TextPiece =
  | { kind: "text"; text: string }
  | {
      kind: "reference";
      /** The words as they appear in the text, e.g. "Isaiah 9:6-7". */
      text: string;
      /** The reference to open, as written, e.g. "Psalm 103:17". */
      reference: string;
      /** True when the session's linkedVerses list has this same passage. */
      inList: boolean;
    };

// A book name (optionally numbered, or "Song of Songs" style), then a chapter,
// then optionally a verse or verse range such as "1:26-38" or "1:18-2:12".
// The lookbehind stops a match starting in the middle of a word.
const CANDIDATE_SOURCE =
  "(?<![\\p{L}\\p{N}])((?:[1-3] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)?) (\\d+(?::\\d+(?:[-–](?:\\d+:)?\\d+)?)?)";

// A list of verses after a verse reference, as in "Isaiah 9:2, 6-7". The
// lookahead refuses a number that starts a new book ("Luke 2:8-20, 1 Samuel 3:1")
// or a new chapter ("Matthew 1:18, 2:1").
const CONTINUATION = /^, (\d+(?:[-–]\d+)?)(?![\d:\-–]|\s+\p{Lu})/u;

/** A key that is the same for "Psalm 103:17" and "Psalms 103:17". */
export function passageKey(reference: Reference): string {
  return [
    reference.book,
    reference.chapter,
    reference.verse ?? "",
    reference.endChapter,
    reference.endVerse ?? "",
  ].join("|");
}

/**
 * Splits text into plain pieces and references. A reference is any passage
 * that parseReference accepts, so "Psalm 103:17" and "2 Samuel 7:12-16" are
 * found. Anything that doesn't parse (e.g. "Jude 5", which needs a chapter)
 * stays plain text. A list such as "Isaiah 9:2, 6-7" becomes two references,
 * "Isaiah 9:2" and "Isaiah 9:6-7", with ", " between them.
 */
export function splitReferences(text: string, linkedVerses: readonly string[]): TextPiece[] {
  const listed = new Set<string>();
  for (const verse of linkedVerses) {
    const parsed = parseReference(verse);
    if (parsed) listed.add(passageKey(parsed));
  }

  const pieces: TextPiece[] = [];
  const pushText = (value: string) => {
    if (value === "") return;
    const last = pieces[pieces.length - 1];
    if (last?.kind === "text") last.text += value;
    else pieces.push({ kind: "text", text: value });
  };
  const pushReference = (words: string, reference: Reference, passage: string) => {
    pieces.push({
      kind: "reference",
      text: words,
      reference: passage,
      inList: listed.has(passageKey(reference)),
    });
  };

  const candidate = new RegExp(CANDIDATE_SOURCE, "gu");
  let cursor = 0;
  let match: RegExpExecArray | null;
  while ((match = candidate.exec(text)) !== null) {
    const words = match[0];
    const parsed = parseReference(words);
    if (!parsed) continue;

    pushText(text.slice(cursor, match.index));
    pushReference(words, parsed, words);
    cursor = match.index + words.length;

    // Verse lists after a verse reference share its book and chapter.
    const rest = CONTINUATION.exec(text.slice(cursor));
    if (parsed.verse !== undefined && rest) {
      const numbers = rest[1];
      const passage = `${parsed.book} ${parsed.chapter}:${numbers}`;
      const next = parseReference(passage);
      if (next) {
        pushText(", ");
        pushReference(numbers, next, passage);
        cursor += rest[0].length;
      }
    }
    candidate.lastIndex = cursor;
  }
  pushText(text.slice(cursor));
  return pieces;
}
