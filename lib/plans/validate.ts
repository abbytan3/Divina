// No dependencies and no file access, so a build script can import this, read
// each plan file and pass the parsed JSON to validatePlan.
import { parseReference } from "./reference.ts";
import { REVIEW_STATUSES, TRANSLATIONS } from "./types.ts";

const PLAN_FIELDS = ["id", "title", "sessions"];
const TEXT_FIELDS = ["openingPrayer", "meditationPrompt", "closingPrayer", "furtherInvitation"];
const SESSION_FIELDS = [
  "id", "day", "date", "passage", "sceneTitle", "devotional", ...TEXT_FIELDS,
  "optionalNotes", "linkedVerses", "reviewStatus",
];

type Json = Record<string, unknown>;

function isObject(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFilled(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "";
}

function isPlanText(value: unknown) {
  if (isFilled(value)) return true;
  return (
    isObject(value) &&
    Object.keys(value).length === TRANSLATIONS.length &&
    TRANSLATIONS.every((translation) => isFilled(value[translation]))
  );
}

function isDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  // Rejects days that don't exist, such as 2026-02-30.
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

function isReference(value: unknown) {
  return typeof value === "string" && parseReference(value) !== null;
}

/**
 * Returns one message per problem; an empty list means the plan is valid.
 * A plan still being written may hold fewer than seven sessions.
 */
export function validatePlan(plan: unknown): string[] {
  if (!isObject(plan)) return ["plan: must be an object"];

  const errors: string[] = [];
  // Unknown fields are errors, which keeps Content Database columns such as
  // reviewer notes out of the app.
  const checkFields = (object: Json, allowed: string[], where: string) => {
    for (const key of Object.keys(object)) {
      if (!allowed.includes(key)) errors.push(`${where}: unknown field "${key}"`);
    }
  };

  checkFields(plan, PLAN_FIELDS, "plan");
  if (!isFilled(plan.id)) errors.push("plan: id is required");
  if (!isFilled(plan.title)) errors.push("plan: title is required");
  if (!Array.isArray(plan.sessions) || plan.sessions.length === 0) {
    errors.push("plan: sessions must be a non-empty list");
    return errors;
  }

  const ids = new Set<string>();
  let previousDate = "";

  plan.sessions.forEach((session: unknown, index) => {
    const where = `sessions[${index}]`;
    if (!isObject(session)) {
      errors.push(`${where}: must be an object`);
      return;
    }
    const fail = (message: string) => errors.push(`${where}: ${message}`);
    checkFields(session, SESSION_FIELDS, where);

    const { id, day, date, passage, sceneTitle, linkedVerses, reviewStatus } = session;

    if (!isFilled(id)) fail("id is required");
    else if (ids.has(id)) fail(`id "${id}" is used twice`);
    else ids.add(id);

    if (day !== index + 1) fail(`day must be ${index + 1}, because days run in order from 1`);

    if (!isDate(date)) fail("date must be a real date written YYYY-MM-DD");
    else if (date <= previousDate) fail("date must be later than the session before");
    else previousDate = date;

    if (!isReference(passage)) fail(`passage ${JSON.stringify(passage)} is not a reference`);
    if (!isFilled(sceneTitle)) fail("sceneTitle is required");

    for (const field of TEXT_FIELDS) {
      if (!isPlanText(session[field])) {
        fail(`${field} must be text, or text for both esv and nlt`);
      }
    }
    if (session.devotional !== undefined && !isPlanText(session.devotional)) {
      fail("devotional must be text, or text for both esv and nlt, or be left out");
    }
    if (session.optionalNotes !== undefined && !isPlanText(session.optionalNotes)) {
      fail("optionalNotes must be left out, be text, or be text for both esv and nlt");
    }

    if (!Array.isArray(linkedVerses)) fail("linkedVerses must be a list (it may be empty)");
    else {
      for (const verse of linkedVerses) {
        if (!isReference(verse)) fail(`linked verse ${JSON.stringify(verse)} is not a reference`);
      }
    }

    if (!(REVIEW_STATUSES as readonly unknown[]).includes(reviewStatus)) {
      fail(`reviewStatus must be ${REVIEW_STATUSES.join(" or ")}`);
    }
  });

  return errors;
}
