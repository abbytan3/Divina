import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { sendNotification } from "web-push";
import content from "../../../../content/reminders/christmas-week.json";
import { accountKey } from "../../../../lib/account/name";
import { readAccount } from "../../../../lib/account/sync";
import {
  isDue, nextUnfinishedDay, parseRecord, reminderKey, reminderMessage, REMINDER_SET,
  type ReminderRecord, type ReminderText,
} from "../../../../lib/reminders/reminders";
import { configured, redis } from "../../../../lib/reminders/store";

// GET or POST /api/reminders/send, called by cron-job.org every 30 minutes with
// "Authorization: Bearer <CRON_SECRET>". 503 if CRON_SECRET (or the VAPID keys,
// or the database) is not set, 401 for a missing or wrong header. Answers with
// counts only. Names and subscriptions are never logged.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const NO_STORE = { "Cache-Control": "no-store" };
const SESSION_IDS = content.days.map((d) => d.sessionId);

function digest(value: string) {
  return createHash("sha256").update(value).digest();
}

function authorised(request: Request, secret: string): boolean {
  const header = request.headers.get("authorization") ?? "";
  const match = /^Bearer (.+)$/.exec(header);
  if (!match) return false;
  return timingSafeEqual(digest(match[1]), digest(secret));
}

function reply(status: number, body: Record<string, unknown>) {
  return NextResponse.json(body, { status, headers: NO_STORE });
}

async function handle(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return reply(503, { error: "not_configured" });
  if (!authorised(request, secret)) return reply(401, { error: "unauthorised" });
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  if (!publicKey || !privateKey || !subject || !configured()) {
    return reply(503, { error: "not_configured" });
  }
  const vapidDetails = { subject, publicKey, privateKey };
  const now = new Date();
  const counts = { checked: 0, sent: 0, skipped: 0, removed: 0, failed: 0 };

  try {
    const members = await redis(["SMEMBERS", REMINDER_SET]);
    const names = Array.isArray(members) ? members.filter((m): m is string => typeof m === "string") : [];

    const one = async (name: string) => {
      counts.checked += 1;
      const record: ReminderRecord | null = parseRecord(await redis(["GET", reminderKey(name)]));
      if (record === null) {
        counts.skipped += 1;
        return;
      }
      const { due, date } = isDue(record, now);
      if (!due) {
        counts.skipped += 1;
        return;
      }
      const stored = readAccount(await redis(["GET", accountKey(name)]));
      const plans = stored.kind === "ok" ? stored.account.plans : undefined;
      const day = nextUnfinishedDay(plans, SESSION_IDS);
      const entry = content.days.find((d) => d.day === day) as ReminderText | undefined;
      if (day === null || !entry) {
        counts.skipped += 1; // all seven days completed: nothing more to send
        return;
      }
      const message = reminderMessage(entry, date);
      try {
        await sendNotification(record.subscription, JSON.stringify(message), {
          TTL: 12 * 60 * 60,
          urgency: "normal",
          vapidDetails,
        });
        await redis(["SET", reminderKey(name), JSON.stringify({ ...record, lastSentDate: date })]);
        counts.sent += 1;
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) {
          await redis(["DEL", reminderKey(name)]);
          await redis(["SREM", REMINDER_SET, name]);
          counts.removed += 1;
        } else {
          counts.failed += 1; // tried again at the next call
        }
      }
    };

    for (let i = 0; i < names.length; i += 10) {
      await Promise.all(
        names.slice(i, i + 10).map((name) =>
          one(name).catch(() => {
            counts.failed += 1;
          }),
        ),
      );
    }
  } catch {
    return reply(502, { error: "database_failed", ...counts });
  }
  return reply(200, counts);
}

export const GET = handle;
export const POST = handle;
