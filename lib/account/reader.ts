// Who is reading on this device, saved in localStorage under "divina.reader":
//   { "version": 1, "name": "Ben Smith", "linked": true }
// `linked` is true once this device may sync with the account for that name:
// either the server had no progress for it, or the reader said yes to
// "Welcome back". Until then the device never sends its progress to the
// account. Pure functions only, so the node check can run them.
import { displayName, nameProblem } from "./name.ts";

export const READER_KEY = "divina.reader";
export const READER_VERSION = 1;

export type Reader = {
  /** As typed, tidied (see displayName). */
  name: string;
  linked: boolean;
};

/** The saved reader, or null when there is none or it can't be read. */
export function parseReader(raw: string | null | undefined): Reader | null {
  if (typeof raw !== "string" || raw === "") return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const { version, name, linked } = value as Record<string, unknown>;
  if (version !== READER_VERSION || typeof name !== "string" || nameProblem(name) !== null) {
    return null;
  }
  return { name: displayName(name), linked: linked === true };
}

export function serializeReader(reader: Reader): string {
  return JSON.stringify({
    version: READER_VERSION,
    name: displayName(reader.name),
    linked: reader.linked,
  });
}
