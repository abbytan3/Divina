// The shape of a plan file in content/plans/. It holds reader-facing fields only
// and stores Bible references, never Bible text.

export const TRANSLATIONS = ["esv", "nlt"] as const;
export type Translation = (typeof TRANSLATIONS)[number];

export const REVIEW_STATUSES = ["Draft", "Approved"] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

/** One string for both translations, or one string for each. */
export type PlanText = string | Record<Translation, string>;

export type Session = {
  /** Never changes once published, e.g. "christmas-week-01". */
  id: string;
  day: number;
  /** YYYY-MM-DD */
  date: string;
  /** A reference such as "Luke 1:26-38". Read it with parseReference. */
  passage: string;
  sceneTitle: string;
  /** A short devotional thought shown before the reading. Optional. */
  devotional?: PlanText;
  openingPrayer: PlanText;
  meditationPrompt: PlanText;
  optionalNotes?: PlanText;
  linkedVerses: string[];
  closingPrayer: PlanText;
  furtherInvitation: PlanText;
  reviewStatus: ReviewStatus;
};

export type Plan = {
  /** Matches the file name, e.g. "christmas-week". */
  id: string;
  title: string;
  /** In reading order. */
  sessions: Session[];
};
