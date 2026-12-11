// The offline download API for the app's pages (browser only). Phase 2's
// Download button calls these. Each reads the plan from the registry below.
import christmasWeek from "../../content/plans/christmas-week.json";
import type { Plan } from "../plans/types.ts";
import {
  downloadPlanFrom,
  describeBytes,
  downloadStatusFor,
  estimateBytes,
  planVerses,
  removeDownloadFrom,
  storedVerseTotalsFrom,
  toOfflinePlan,
  type DownloadOptions,
  type DownloadResult,
  type DownloadStatus,
  type OfflineDeps,
  type OfflinePlan,
  type VerseTotals,
} from "./download.ts";
import { PASSAGE_CACHE } from "./keys.ts";

export type { DownloadOptions, DownloadResult, DownloadStatus, VerseTotals };
export { describeBytes } from "./download.ts";
export { OFFLINE_TRANSLATIONS } from "./keys.ts";
export { VERSE_CAP } from "./verses.ts";

/** Plans that can be downloaded. Add a plan here when it ships. */
const PLANS: OfflinePlan[] = [toOfflinePlan(christmasWeek as Plan)];

function browserDeps(): OfflineDeps {
  return {
    openCache: async () => {
      if (typeof caches === "undefined") throw new Error("Cache Storage is not available");
      return caches.open(PASSAGE_CACHE);
    },
    fetch: (input, init) => fetch(input, init),
    origin: location.origin,
  };
}

/**
 * Asks the browser to keep the app's storage under pressure. Best effort: the
 * answer is not needed, and Home Screen apps on iPhone are not cleared after
 * seven days of disuse the way Safari tabs are.
 */
async function askToPersist() {
  try {
    await navigator.storage?.persist?.();
  } catch {
    // Ignored on purpose.
  }
}

/** Downloads the plan's passages in ESV and NLT. Never throws. */
export async function downloadPlan(
  planId: string,
  options?: DownloadOptions,
): Promise<DownloadResult> {
  await askToPersist();
  return downloadPlanFrom(planId, PLANS, browserDeps(), options);
}

/** Null for a plan that cannot be downloaded or when storage is unavailable. */
export async function downloadStatus(planId: string): Promise<DownloadStatus | null> {
  const plan = PLANS.find((candidate) => candidate.id === planId);
  if (!plan) return null;
  try {
    return await downloadStatusFor(plan, browserDeps());
  } catch {
    return null;
  }
}

/** True when every passage of the plan is stored in both translations. */
export async function isPlanDownloaded(planId: string): Promise<boolean> {
  return (await downloadStatus(planId))?.complete ?? false;
}

/** Approximate bytes the plan's stored passages take, 0 if none. */
export async function downloadBytes(planId: string): Promise<number> {
  return (await downloadStatus(planId))?.bytes ?? 0;
}

/** Verses the plan stores per translation, whether or not it is downloaded. */
export function planVerseTotals(planId: string): VerseTotals | null {
  const plan = PLANS.find((candidate) => candidate.id === planId);
  if (!plan) return null;
  return planVerses(plan);
}

/** Verses stored on this device per translation, across every plan. */
export async function storedVerseTotals(): Promise<VerseTotals> {
  try {
    return await storedVerseTotalsFrom(browserDeps());
  } catch {
    return { esv: 0, nlt: 0 };
  }
}

/** Removes the plan's passages (keeping any another download needs). */
export async function removeDownload(planId: string): Promise<number> {
  try {
    return await removeDownloadFrom(planId, PLANS, browserDeps());
  } catch {
    return 0;
  }
}

/** Ids of the plans that can be downloaded. */
export function downloadablePlanIds(): string[] {
  return PLANS.map((plan) => plan.id);
}

/** About how many bytes the plan will take on the device; null for an unknown plan. */
export function planSizeEstimate(planId: string): number | null {
  const plan = PLANS.find((candidate) => candidate.id === planId);
  return plan ? estimateBytes(plan) : null;
}

/**
 * The status of every downloadable plan, for "My downloaded plans" and "Plans
 * to download" (a plan is downloaded when `complete` is true, partly saved when
 * `stored` is more than 0). Empty if storage is unavailable.
 */
export async function listPlanDownloads(): Promise<DownloadStatus[]> {
  const statuses = await Promise.all(PLANS.map((plan) => downloadStatus(plan.id)));
  return statuses.filter((status): status is DownloadStatus => status !== null);
}
