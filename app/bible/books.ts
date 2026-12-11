// The 66 books with their chapter counts. Names are exactly what
// lib/plans/reference.ts's parseReference accepts, so `/api/passage` takes them.
export type Testament = "old" | "new";

export type Book = {
  name: string;
  /** Used in the URL, e.g. /bible/song-of-songs/1 */
  slug: string;
  chapters: number;
  testament: Testament;
  /**
   * Only for the five one-chapter books. parseReference rejects "Jude 1" as
   * ambiguous, so the whole chapter is requested as "Jude 1:1-25".
   */
  lastVerse?: number;
};

const OLD: [string, number][] = [
  ["Genesis", 50], ["Exodus", 40], ["Leviticus", 27], ["Numbers", 36],
  ["Deuteronomy", 34], ["Joshua", 24], ["Judges", 21], ["Ruth", 4],
  ["1 Samuel", 31], ["2 Samuel", 24], ["1 Kings", 22], ["2 Kings", 25],
  ["1 Chronicles", 29], ["2 Chronicles", 36], ["Ezra", 10], ["Nehemiah", 13],
  ["Esther", 10], ["Job", 42], ["Psalms", 150], ["Proverbs", 31],
  ["Ecclesiastes", 12], ["Song of Songs", 8], ["Isaiah", 66], ["Jeremiah", 52],
  ["Lamentations", 5], ["Ezekiel", 48], ["Daniel", 12], ["Hosea", 14],
  ["Joel", 3], ["Amos", 9], ["Obadiah", 1], ["Jonah", 4], ["Micah", 7],
  ["Nahum", 3], ["Habakkuk", 3], ["Zephaniah", 3], ["Haggai", 2],
  ["Zechariah", 14], ["Malachi", 4],
];

const NEW: [string, number][] = [
  ["Matthew", 28], ["Mark", 16], ["Luke", 24], ["John", 21], ["Acts", 28],
  ["Romans", 16], ["1 Corinthians", 16], ["2 Corinthians", 13],
  ["Galatians", 6], ["Ephesians", 6], ["Philippians", 4], ["Colossians", 4],
  ["1 Thessalonians", 5], ["2 Thessalonians", 3], ["1 Timothy", 6],
  ["2 Timothy", 4], ["Titus", 3], ["Philemon", 1], ["Hebrews", 13],
  ["James", 5], ["1 Peter", 5], ["2 Peter", 3], ["1 John", 5], ["2 John", 1],
  ["3 John", 1], ["Jude", 1], ["Revelation", 22],
];

const LAST_VERSE: Record<string, number> = {
  Obadiah: 21,
  Philemon: 25,
  "2 John": 13,
  "3 John": 14,
  Jude: 25,
};

function slugify(name: string): string {
  return name.toLowerCase().replace(/\s+/g, "-");
}

function build(rows: [string, number][], testament: Testament): Book[] {
  return rows.map(([name, chapters]) => ({
    name,
    slug: slugify(name),
    chapters,
    testament,
    ...(LAST_VERSE[name] ? { lastVerse: LAST_VERSE[name] } : {}),
  }));
}

/** Genesis to Revelation, in order. */
export const BOOKS: readonly Book[] = [...build(OLD, "old"), ...build(NEW, "new")];

export function findBook(slug: string): Book | undefined {
  return BOOKS.find((book) => book.slug === slug);
}

/** Parses a URL chapter segment. Only whole numbers inside the book count. */
export function parseChapter(book: Book, text: string): number | null {
  if (!/^[1-9]\d{0,2}$/.test(text)) return null;
  const chapter = Number(text);
  return chapter <= book.chapters ? chapter : null;
}

/** The reference `/api/passage` takes for a whole chapter, e.g. "Luke 1". */
export function chapterReference(book: Book, chapter: number): string {
  if (book.lastVerse) return `${book.name} ${chapter}:1-${book.lastVerse}`;
  return `${book.name} ${chapter}`;
}

export type ChapterLink = { book: Book; chapter: number };

export function previousChapter(book: Book, chapter: number): ChapterLink | null {
  if (chapter > 1) return { book, chapter: chapter - 1 };
  const index = BOOKS.indexOf(book);
  if (index === 0) return null;
  const before = BOOKS[index - 1];
  return { book: before, chapter: before.chapters };
}

export function nextChapter(book: Book, chapter: number): ChapterLink | null {
  if (chapter < book.chapters) return { book, chapter: chapter + 1 };
  const index = BOOKS.indexOf(book);
  if (index === BOOKS.length - 1) return null;
  return { book: BOOKS[index + 1], chapter: 1 };
}
