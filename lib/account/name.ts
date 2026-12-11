// Reader names. Pure functions only: no storage, no React, so
// `node lib/account/account.check.ts` can run them.
//
// A reader's account is keyed by their full name, normalised: trimmed, runs
// of spaces collapsed to one, lowercased. "Ben Smith" and "ben  smith " are the
// same account; "Ben Smith" and "Ben Lee" are not. Two people with the same
// full name share an account (an accepted limit for friends and family).

export const MAX_NAME_LENGTH = 80;

/** The name as the reader typed it, tidied: trimmed, single spaces. */
export function displayName(raw: string): string {
  // NFC so the same visible letters (é typed two ways) give the same key.
  return raw.normalize("NFC").replace(/\s+/gu, " ").trim();
}

/** The account key part: the tidied name, lowercased. */
export function normaliseName(raw: string): string {
  return displayName(raw).toLowerCase();
}

/** The first word of the name, as typed ("Ben" from "Ben Smith"). */
export function firstName(raw: string): string {
  return displayName(raw).split(" ")[0] ?? "";
}

/** A message for the reader when the name can't be used, or null when it can. */
export function nameProblem(raw: unknown): string | null {
  if (typeof raw !== "string") return "Please enter your name.";
  const name = displayName(raw);
  if (name === "") return "Please enter your name.";
  if (name.length > MAX_NAME_LENGTH) {
    return `Please use ${MAX_NAME_LENGTH} characters or fewer.`;
  }
  // Control characters (other than spaces, already collapsed) have no place in a name.
  if (/\p{Cc}/u.test(name)) return "Please use letters, spaces and punctuation only.";
  if (!/\p{L}/u.test(name)) return "Please include at least one letter.";
  return null;
}

/** The database key for one reader, e.g. "divina:reader:ben smith". */
export function accountKey(raw: string): string {
  return `divina:reader:${normaliseName(raw)}`;
}
