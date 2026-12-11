"use client";

import { deviceProgress, mergeServerProgress } from "../progress/use-progress";

export type SyncResult = "synced" | "exists" | "unavailable";

/**
 * Sends this device's progress to the account for `name` and merges the
 * account's progress back in. With confirm false, an account that already has
 * progress is left alone and the answer is "exists". Offline, without a
 * database (503) or on any error the answer is "unavailable" and the device
 * carries on by itself; the next sync sends everything again.
 */
export async function syncAccount(
  name: string,
  confirm: boolean,
  timeoutMs = 8_000,
): Promise<SyncResult> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return "unavailable";
  try {
    // POST so the service worker never answers from its GET /api cache.
    const response = await fetch("/api/account", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, confirm, plans: deviceProgress() }),
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) return "unavailable";
    const data: unknown = await response.json();
    if (typeof data !== "object" || data === null) return "unavailable";
    const { status, plans } = data as { status?: unknown; plans?: unknown };
    if (status === "exists" && !confirm) return "exists";
    if (status === "synced" && Array.isArray(plans)) {
      mergeServerProgress(plans);
      return "synced";
    }
    return "unavailable";
  } catch {
    return "unavailable";
  }
}
