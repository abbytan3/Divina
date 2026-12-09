const BOOKS = [
  "Genesis", "Exodus", "Leviticus", "Numbers", "Deuteronomy", "Joshua",
  "Judges", "Ruth", "1 Samuel", "2 Samuel", "1 Kings", "2 Kings",
  "1 Chronicles", "2 Chronicles", "Ezra", "Nehemiah", "Esther", "Job",
  "Psalms", "Proverbs", "Ecclesiastes", "Song of Songs", "Isaiah", "Jeremiah",
  "Lamentations", "Ezekiel", "Daniel", "Hosea", "Joel", "Amos", "Obadiah",
  "Jonah", "Micah", "Nahum", "Habakkuk", "Zephaniah", "Haggai", "Zechariah",
  "Malachi", "Matthew", "Mark", "Luke", "John", "Acts", "Romans",
  "1 Corinthians", "2 Corinthians", "Galatians", "Ephesians", "Philippians",
  "Colossians", "1 Thessalonians", "2 Thessalonians", "1 Timothy", "2 Timothy",
  "Titus", "Philemon", "Hebrews", "James", "1 Peter", "2 Peter", "1 John",
  "2 John", "3 John", "Jude", "Revelation",
];

const ALIASES: Record<string, string> = {
  Psalm: "Psalms",
  "Song of Solomon": "Song of Songs",
};

// With one chapter, "Jude 5" would be ambiguous, so these need "Jude 1:5".
const ONE_CHAPTER_BOOKS = ["Obadiah", "Philemon", "2 John", "3 John", "Jude"];

export type Reference = {
  book: string;
  chapter: number;
  /** Absent when the reference is a whole chapter. */
  verse?: number;
  /** Same as chapter and verse for a single verse. */
  endChapter: number;
  endVerse?: number;
};

// "Psalm 23", "Luke 1:38", "Luke 1:26-38" or "Matthew 1:18-2:12".
const PATTERN = /^(.+?) (\d+)(?::(\d+)(?:[-–](?:(\d+):)?(\d+))?)?$/;

/**
 * Returns null if the string isn't a reference. Checks the book name and the
 * order of the range, not whether the chapter or verse exists.
 */
export function parseReference(input: string): Reference | null {
  const match = PATTERN.exec(input);
  if (!match) return null;

  const [, name, chapterText, verseText, endChapterText, endVerseText] = match;
  const book = Object.hasOwn(ALIASES, name) ? ALIASES[name] : name;
  if (!BOOKS.includes(book)) return null;

  const chapter = Number(chapterText);
  if (chapter < 1) return null;

  if (verseText === undefined) {
    if (ONE_CHAPTER_BOOKS.includes(book)) return null;
    return { book, chapter, endChapter: chapter };
  }

  const verse = Number(verseText);
  const endChapter = endChapterText ? Number(endChapterText) : chapter;
  const endVerse = endVerseText ? Number(endVerseText) : verse;
  if (verse < 1 || endVerse < 1) return null;
  if (endChapter < chapter) return null;
  if (endChapter === chapter && endVerse < verse) return null;

  return { book, chapter, verse, endChapter, endVerse };
}
