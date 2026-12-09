/** The verses a session shows, whichever source they came from. */
export type PassageVerse = { chapter: number; verse: number; text: string };

export type PassageText = { reference: string; verses: PassageVerse[] };
