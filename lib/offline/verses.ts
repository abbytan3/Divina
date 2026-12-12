// Counts the Bible verses a set of references stores, for the offline cap.
// No browser globals, so `node lib/offline/offline.check.ts` can import it.
import { parseReference } from "../plans/reference.ts";

/**
 * At most this many verses are stored on the device per translation, across
 * every downloaded plan. The ESV licence allows 500 verses (or half a book,
 * whichever is less); the same cap is applied to the NLT.
 */
export const VERSE_CAP = 500;

/**
 * Verse counts for chapters that a whole-chapter or cross-chapter reference
 * may need. Single-chapter ranges such as "Luke 1:26-38" never need this table.
 * A chapter missing here is counted as MAX_CHAPTER_VERSES, which over-counts,
 * so the cap is never broken by a missing entry. Add a chapter when a plan
 * uses it whole or crosses into it (offline.check.ts flags such plans).
 */
const CHAPTER_VERSES: Record<string, number> = {
  "Psalms 23": 6,
  "Matthew 1": 25,
  "Matthew 2": 23,
  "Luke 1": 80,
  "Luke 2": 52,
  "John 1": 51,
};

/** The longest chapter in the Bible (Psalm 119). */
export const MAX_CHAPTER_VERSES = 176;

export type VerseCount = {
  /** Each verse as "Book chapter:verse", for de-duplicating overlaps. */
  verses: string[];
  /** Verses counted from MAX_CHAPTER_VERSES because a chapter is not in the table. */
  estimated: number;
};

/** Null if the reference does not parse. */
export function referenceVerses(input: string): VerseCount | null {
  const ref = parseReference(input.trim());
  if (!ref) return null;

  const verses: string[] = [];
  let estimated = 0;
  for (let chapter = ref.chapter; chapter <= ref.endChapter; chapter++) {
    const first = chapter === ref.chapter && ref.verse !== undefined ? ref.verse : 1;
    let last: number | undefined;
    if (chapter === ref.endChapter && ref.endVerse !== undefined) {
      last = ref.endVerse;
    } else {
      last = CHAPTER_VERSES[`${ref.book} ${chapter}`];
    }
    if (last === undefined) {
      estimated += MAX_CHAPTER_VERSES - first + 1;
      continue;
    }
    for (let verse = first; verse <= last; verse++) {
      verses.push(`${ref.book} ${chapter}:${verse}`);
    }
  }
  return { verses, estimated };
}

/**
 * How many verses the references store together, counting an overlap once.
 * Unparseable references are ignored here; callers reject them first.
 */
export function countVerses(references: Iterable<string>): number {
  const seen = new Set<string>();
  let estimated = 0;
  for (const reference of references) {
    const count = referenceVerses(reference);
    if (!count) continue;
    for (const verse of count.verses) seen.add(verse);
    estimated += count.estimated;
  }
  return seen.size + estimated;
}
