import { NextResponse } from "next/server";
import { nameProblem, normaliseName } from "../../../lib/account/name";
import { buildRecord, parseRecord, parseReminderRequest, reminderKey, REMINDER_SET } from "../../../lib/reminders/reminders";
import { configured, DatabaseError, redis } from "../../../lib/reminders/store";

// POST /api/reminders
// Body: { name, enabled: false }  deletes the reader's reminder record, or
//       { name, enabled: true, time: "HH:MM", timeZone, subscription }  saves it.
// 200 { status: "saved" | "removed" }. 400/413 bad input, 503 database not set
// up, 502 database failed. Errors are { error: { code, message } }.
// POST only (the service worker caches same-origin GET /api/*); no-store.
// Names and subscriptions are never logged: this handler writes nothing to the console.

const NO_STORE = { "Cache-Control": "no-store" };
const MAX_BODY = 8_000;

function failure(status: number, code: string, message: string) {
  return NextResponse.json({ error: { code, message } }, { status, headers: NO_STORE });
}

export async function POST(request: Request) {
  const text = await request.text().catch(() => null);
  if (text === null) return failure(400, "bad_body", "The body could not be read.");
  if (new TextEncoder().encode(text).length > MAX_BODY) return failure(413, "too_large", "The body is too large.");
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return failure(400, "bad_json", "The body must be JSON.");
  }
  const parsed = parseReminderRequest(body, nameProblem);
  if (!parsed.ok) return failure(400, parsed.code, parsed.message);
  if (!configured()) return failure(503, "not_configured", "Reminders are not set up on this server.");
  const req = parsed.value;
  const key = reminderKey(req.name);
  try {
    if (!req.enabled) {
      await redis(["DEL", key]);
      await redis(["SREM", REMINDER_SET, normaliseName(req.name)]);
      return NextResponse.json({ status: "removed" }, { headers: NO_STORE });
    }
    const existing = parseRecord(await redis(["GET", key]));
    const record = buildRecord(req, existing, new Date());
    await redis(["SET", key, JSON.stringify(record)]);
    await redis(["SADD", REMINDER_SET, normaliseName(req.name)]);
    return NextResponse.json({ status: "saved" }, { headers: NO_STORE });
  } catch (error) {
    if (error instanceof DatabaseError && error.message === "not_configured") {
      return failure(503, "not_configured", "Reminders are not set up on this server.");
    }
    return failure(502, "database_failed", "The reminder could not be saved right now.");
  }
}
