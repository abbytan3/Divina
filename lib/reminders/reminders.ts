// Daily reminders. Pure functions only (no fetch, no storage, no React), so
// `node lib/reminders/reminders.check.ts` can run them.
//
// One record per reader, JSON under reminderKey(name):
//   { version, minutes, timeZone, subscription, lastSentDate }
// `minutes` is the local time of day (0..1410, a multiple of 30), `timeZone`
// the phone's IANA zone, `lastSentDate` the local YYYY-MM-DD of the last
// reminder (at most one per reader per local day).
import { emptyProgress, parseProgress } from "../progress/progress.ts";
import { normaliseName } from "../account/name.ts";

export const REMINDER_VERSION = 1;
export const PLAN_ID = "christmas-week";
export const TOTAL_DAYS = 7;
export const STEP_MINUTES = 30;

export type PushSubscriptionData = {
  endpoint: string;
  keys: { p256dh: string; auth: string };
};

export type ReminderRecord = {
  version: typeof REMINDER_VERSION;
  minutes: number;
  timeZone: string;
  subscription: PushSubscriptionData;
  lastSentDate: string | null;
};

export type ReminderRequest =
  | { enabled: false; name: string }
  | { enabled: true; name: string; time: string; timeZone: string; subscription: PushSubscriptionData };

export type ReminderText = {
  day: number;
  sessionId: string;
  title: string;
  text: string;
  titleOtherDates: string;
  textOtherDates: string;
};

type Parsed<T> = { ok: true; value: T } | { ok: false; code: string; message: string };

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export const reminderKey = (name: string) => `divina:reminder:${normaliseName(name)}`;
export const REMINDER_SET = "divina:reminders";

const TIME = /^([01]\d|2[0-3]):(00|30)$/;
const BASE64URL = /^[A-Za-z0-9_-]+={0,2}$/;
// Only real push services: the server posts to this address, so it must never
// be a URL a reader can point at something else.
const PUSH_HOSTS = [
  /(^|\.)fcm\.googleapis\.com$/,
  /(^|\.)push\.apple\.com$/,
  /(^|\.)push\.services\.mozilla\.com$/,
  /(^|\.)notify\.windows\.com$/,
];

export function timeToMinutes(time: string): number | null {
  const match = TIME.exec(time);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

export function minutesToTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function isTimeZone(value: unknown): value is string {
  if (typeof value !== "string" || value.length === 0 || value.length > 64) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export function isPushSubscription(value: unknown): value is PushSubscriptionData {
  if (!isObject(value) || typeof value.endpoint !== "string" || !isObject(value.keys)) return false;
  const { p256dh, auth } = value.keys;
  if (typeof p256dh !== "string" || typeof auth !== "string") return false;
  if (p256dh.length > 200 || auth.length > 100 || !BASE64URL.test(p256dh) || !BASE64URL.test(auth)) return false;
  if (value.endpoint.length > 2048) return false;
  let url: URL;
  try {
    url = new URL(value.endpoint);
  } catch {
    return false;
  }
  return url.protocol === "https:" && url.port === "" && PUSH_HOSTS.some((re) => re.test(url.hostname));
}

/** Checks a request body (already JSON-parsed). */
export function parseReminderRequest(body: unknown, nameProblem: (n: unknown) => string | null): Parsed<ReminderRequest> {
  const fail = (code: string, message: string) => ({ ok: false as const, code, message });
  if (!isObject(body)) return fail("bad_body", "The body must be a JSON object.");
  const problem = nameProblem(body.name);
  if (problem !== null) return fail("bad_name", problem);
  const name = body.name as string;
  if (typeof body.enabled !== "boolean") return fail("bad_enabled", "enabled must be true or false.");
  if (!body.enabled) return { ok: true, value: { enabled: false, name } };
  if (typeof body.time !== "string" || timeToMinutes(body.time) === null) {
    return fail("bad_time", "time must be HH:MM on the hour or half hour.");
  }
  if (!isTimeZone(body.timeZone)) return fail("bad_time_zone", "timeZone must be an IANA time zone.");
  if (!isPushSubscription(body.subscription)) return fail("bad_subscription", "subscription is not a valid push subscription.");
  const { endpoint, keys } = body.subscription;
  return {
    ok: true,
    value: { enabled: true, name, time: body.time, timeZone: body.timeZone, subscription: { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } } },
  };
}

/** The local date (YYYY-MM-DD) and minutes since midnight in a time zone. */
export function localParts(now: Date, timeZone: string): { date: string; minutes: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    minutes: Number(get("hour")) * 60 + Number(get("minute")),
  };
}

/** Builds the stored record. A time already past today starts as "sent today", so saving never fires at once. */
export function buildRecord(
  request: Extract<ReminderRequest, { enabled: true }>,
  existing: ReminderRecord | null,
  now: Date,
): ReminderRecord {
  const minutes = timeToMinutes(request.time) as number;
  const local = localParts(now, request.timeZone);
  let lastSentDate = existing?.lastSentDate ?? null;
  if (minutes <= local.minutes) lastSentDate = local.date;
  return { version: REMINDER_VERSION, minutes, timeZone: request.timeZone, subscription: request.subscription, lastSentDate };
}

export function parseRecord(raw: unknown): ReminderRecord | null {
  if (typeof raw !== "string") return null;
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isObject(v) || v.version !== REMINDER_VERSION) return null;
  if (typeof v.minutes !== "number" || !Number.isInteger(v.minutes) || v.minutes < 0 || v.minutes >= 1440 || v.minutes % STEP_MINUTES !== 0) return null;
  if (!isTimeZone(v.timeZone) || !isPushSubscription(v.subscription)) return null;
  if (v.lastSentDate !== null && (typeof v.lastSentDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v.lastSentDate))) return null;
  return { version: REMINDER_VERSION, minutes: v.minutes, timeZone: v.timeZone, subscription: v.subscription, lastSentDate: v.lastSentDate };
}

/** Due when the local time has reached the chosen time and nothing went out today. Late calls still count. */
export function isDue(record: ReminderRecord, now: Date): { due: boolean; date: string } {
  const local = localParts(now, record.timeZone);
  return { due: local.minutes >= record.minutes && record.lastSentDate !== local.date, date: local.date };
}

/** First day (1..7) not completed in the account's christmas-week record, or null when all are. */
export function nextUnfinishedDay(plans: Record<string, unknown> | undefined, sessionIds: readonly string[]): number | null {
  const stored = plans?.[PLAN_ID];
  const record = stored === undefined ? emptyProgress(PLAN_ID) : parseProgress(JSON.stringify(stored), PLAN_ID);
  const index = sessionIds.findIndex((id) => !record.completed.includes(id));
  return index === -1 ? null : index + 1;
}

/** Title and text for a day. The Christmas wording is used only on 24 and 25 December, local date. */
export function reminderMessage(entry: ReminderText, localDate: string): { title: string; body: string; url: string } {
  const christmas = localDate.endsWith("-12-24") || localDate.endsWith("-12-25");
  return {
    title: christmas ? entry.title : entry.titleOtherDates,
    body: christmas ? entry.text : entry.textOtherDates,
    url: `/plan/${PLAN_ID}/day/${entry.day}`,
  };
}
