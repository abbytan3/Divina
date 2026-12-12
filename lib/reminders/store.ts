// Upstash REST access for reminders. Server only: used by route handlers.
// Same plain fetch as app/api/account/route.ts; the token never leaves the server.
export class DatabaseError extends Error {}

const TIMEOUT_MS = 5_000;

export function configured(): boolean {
  return Boolean(process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN);
}

export async function redis(command: string[]): Promise<unknown> {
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
      signal: AbortSignal.timeout(TIMEOUT_MS),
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
