import { NextResponse } from "next/server";
import { accountKey } from "../../../lib/account/name";
import {
  accountPlans,
  hasProgress,
  LIMITS,
  mergeAccount,
  parseSyncRequest,
  readAccount,
} from "../../../lib/account/sync";

// POST /api/account
// Body: { name, confirm: boolean, plans: [<T16 progress record>, ...] }
// 200: { status: "synced", plans: [...] }  every plan record in the account,
//      after merging in the device's (union; nothing is un-completed).
// 200: { status: "exists" }  confirm was false and the account already has
//      progress; nothing was changed. The app asks "Welcome back" first.
// 400 / 413: bad input. 409: the account was saved by a newer version.
// 503: database not set up. 502: database failed.
// Errors are { error: { code, message } }.
//
// POST, not GET: the service worker's default runtime cache keeps same-origin
// GET /api/* responses for 24 hours, and never caches POST, so a sync answer
// can't be replayed stale. no-store covers browsers and proxies too.
//
// Readers' names are never logged: this handler writes nothing to the console.

const NO_STORE = { "Cache-Control": "no-store" };
const DATABASE_TIMEOUT_MS = 5_000;

function failure(status: number, code: string, message: string) {
  return NextResponse.json({ error: { code, message } }, { status, headers: NO_STORE });
}

class DatabaseError extends Error {}

/** One Redis command over Upstash's REST API. The token stays on the server. */
async function redis(command: string[]): Promise<unknown> {
  const url = process.env.KV_REST_API_URL;
  const token = process.env.KV_REST_API_TOKEN;
  if (!url || !token) throw new DatabaseError("not_configured");
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(command),
      cache: "no-store",
      signal: AbortSignal.timeout(DATABASE_TIMEOUT_MS),
    });
  } catch {
    throw new DatabaseError("unreachable");
  }
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok || typeof data !== "object" || data === null || "error" in data) {
    throw new DatabaseError("failed");
  }
  return (data as { result?: unknown }).result ?? null;
}

function configured(): boolean {
  return Boolean(process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN);
}

export async function POST(request: Request) {
  if (!configured()) {
    return failure(503, "not_configured", "Accounts are not set up on this server. Progress stays on this device.");
  }

  const text = await request.text().catch(() => null);
  if (text === null) return failure(400, "bad_body", "The body could not be read.");
  if (new TextEncoder().encode(text).length > LIMITS.body) {
    return failure(413, "too_large", `The body must be ${LIMITS.body} bytes or fewer.`);
  }
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return failure(400, "bad_json", "The body must be JSON.");
  }
  const parsed = parseSyncRequest(body);
  if (!parsed.ok) return failure(400, parsed.error.code, parsed.error.message);
  const { name, confirm, plans } = parsed.value;
  const key = accountKey(name);

  try {
    const stored = readAccount(await redis(["GET", key]));
    if (stored.kind === "newer") {
      return failure(409, "newer_version", "This account was saved by a newer version of Divina. Progress stays on this device.");
    }
    const account = stored.kind === "ok" ? stored.account : null;
    if (!confirm && hasProgress(account)) {
      return NextResponse.json({ status: "exists" }, { headers: NO_STORE });
    }
    const merged = mergeAccount(account, plans);
    if (!merged.ok) return failure(400, merged.error.code, merged.error.message);
    // Read then write: if two devices sync in the same instant one union can
    // be lost, but each device re-sends its whole record on every sync, so
    // the next sync puts it back.
    if (merged.changed) await redis(["SET", key, JSON.stringify(merged.account)]);
    return NextResponse.json(
      { status: "synced", plans: accountPlans(merged.account) },
      { headers: NO_STORE },
    );
  } catch (error) {
    if (error instanceof DatabaseError && error.message === "not_configured") {
      return failure(503, "not_configured", "Accounts are not set up on this server. Progress stays on this device.");
    }
    return failure(502, "database_failed", "Progress could not be synced right now. It is saved on this device.");
  }
}
