// Downloads a plan's Bible passages (ESV and NLT) into Cache Storage, so the
// service worker can answer GET /api/passage offline. The cache, fetch and
// origin are passed in, so offline.check.ts can run this under node with fakes;
// lib/offline/index.ts binds the real browser ones.
import type { Plan } from "../plans/types.ts";
import {
  canonicalReference,
  OFFLINE_TRANSLATIONS,
  parsePassageKey,
  passageKey,
  type OfflineTranslation,
} from "./keys.ts";
import { countVerses, VERSE_CAP } from "./verses.ts";

/** The parts of Cache this code uses. */
export type PassageCache = {
  match(request: RequestInfo | URL): Promise<Response | undefined>;
  put(request: RequestInfo | URL, response: Response): Promise<void>;
  delete(request: RequestInfo | URL): Promise<boolean>;
  keys(): Promise<readonly Request[]>;
};

export type OfflineDeps = {
  openCache(): Promise<PassageCache>;
  fetch(input: string, init?: RequestInit): Promise<Response>;
  /** e.g. "https://divina.app", for turning cache keys into absolute URLs. */
  origin: string;
};

/** A plan reduced to what downloading needs (see toOfflinePlan). */
export type OfflinePlan = {
  id: string;
  /** Canonical and distinct. */
  references: string[];
  /** References in the plan file that do not parse; a download refuses if any. */
  invalid: string[];
};

export type VerseTotals = Record<OfflineTranslation, number>;

export type DownloadErrorCode =
  | "unknown_plan"
  | "invalid_reference"
  | "verse_cap"
  | "storage_unavailable"
  | "storage_failed"
  | "fetch_failed";

export type DownloadResult =
  | {
      ok: true;
      planId: string;
      /** Passages (one reference in one translation) stored for this plan. */
      stored: number;
      total: number;
      /** Verses this plan stores, per translation. */
      verses: VerseTotals;
      /** Approximate size on the device. */
      bytes: number;
    }
  | {
      ok: false;
      planId: string;
      code: DownloadErrorCode;
      /** Plain words, safe to show a reader. */
      message: string;
      /** Passages already stored; a retry fetches only the rest. */
      stored: number;
      total: number;
      /** "Luke 1:26-38 (ESV)" for each passage that could not be fetched or saved. */
      failed: string[];
    };

export type DownloadStatus = {
  planId: string;
  /** Every passage in both translations is stored. */
  complete: boolean;
  stored: number;
  total: number;
  verses: VerseTotals;
  bytes: number;
};

export type DownloadOptions = {
  /** Called after each passage is stored. */
  onProgress?(stored: number, total: number): void;
  /** Parallel requests. Kept low so the Bible APIs' per-minute limits are safe. */
  concurrency?: number;
};

/** What a stored passage holds: exactly the fields GET /api/passage returns. */
type StoredPassage = {
  reference: string;
  translation: OfflineTranslation;
  text: string;
  /** Missing on passages saved before verse numbers were added. */
  numberedText?: string;
  attribution: string;
};

/**
 * Every distinct passage and linked verse in the plan, in canonical form, plus
 * any that do not parse (which make a download refuse).
 */
export function planReferences(plan: Pick<Plan, "sessions">): {
  references: string[];
  invalid: string[];
} {
  const references = new Set<string>();
  const invalid: string[] = [];
  for (const session of plan.sessions) {
    for (const reference of [session.passage, ...session.linkedVerses]) {
      const canonical = canonicalReference(reference);
      if (canonical) references.add(canonical);
      else invalid.push(reference);
    }
  }
  return { references: [...references], invalid };
}

export function toOfflinePlan(plan: Pick<Plan, "id" | "sessions">): OfflinePlan {
  return { id: plan.id, ...planReferences(plan) };
}

/**
 * Only a 200 JSON answer for the translation asked for, with real text, is
 * stored. Anything else (an error body, another translation such as WEB, an
 * empty text) is refused, so the device never holds or shows WEB.
 */
export function usablePassage(
  body: unknown,
  translation: OfflineTranslation,
): StoredPassage | null {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return null;
  const { reference, translation: answered, text, numberedText, attribution } = body as Record<
    string,
    unknown
  >;
  if (answered !== translation) return null;
  if (typeof reference !== "string" || reference.trim() === "") return null;
  if (typeof text !== "string" || text.trim() === "") return null;
  if (typeof attribution !== "string" || attribution.trim() === "") return null;
  const numbered = typeof numberedText === "string" ? { numberedText } : {};
  return { reference, translation, text, ...numbered, attribution };
}

const LABEL: Record<OfflineTranslation, string> = { esv: "ESV", nlt: "NLT" };

function absolute(key: string, deps: OfflineDeps): string {
  return new URL(key, deps.origin).href;
}

function planKeys(plan: OfflinePlan) {
  const keys: { reference: string; translation: OfflineTranslation; key: string }[] = [];
  for (const reference of plan.references) {
    for (const translation of OFFLINE_TRANSLATIONS) {
      const key = passageKey(reference, translation);
      if (key) keys.push({ reference, translation, key });
    }
  }
  return keys;
}

/** The references stored now, per translation, read from the cache's keys. */
async function storedReferences(
  cache: PassageCache,
  deps: OfflineDeps,
): Promise<Record<OfflineTranslation, Set<string>>> {
  const stored = { esv: new Set<string>(), nlt: new Set<string>() };
  for (const request of await cache.keys()) {
    const parsed = parsePassageKey(request.url, deps.origin);
    if (parsed) stored[parsed.translation].add(parsed.reference);
  }
  return stored;
}

/**
 * Drops entries no known plan needs (a plan whose references changed, or a
 * key this code cannot read), so they stop counting towards the cap.
 */
async function pruneOrphans(cache: PassageCache, plans: OfflinePlan[], deps: OfflineDeps) {
  const wanted = new Set(plans.flatMap((plan) => planKeys(plan).map(({ key }) => absolute(key, deps))));
  for (const request of await cache.keys()) {
    if (!wanted.has(request.url)) await cache.delete(request);
  }
}

async function bytesOf(cache: PassageCache, urls: string[]): Promise<number> {
  let bytes = 0;
  for (const url of urls) {
    const response = await cache.match(url);
    if (response) bytes += (await response.blob()).size;
  }
  return bytes;
}

/** Verses the plan stores per translation (the same references in both). */
export function planVerses(plan: OfflinePlan): VerseTotals {
  const count = countVerses(plan.references);
  return { esv: count, nlt: count };
}

// Rough size of one stored verse of plain text plus the JSON around each
// passage, measured on real ESV and NLT answers, for "about how much space".
const BYTES_PER_VERSE = 170;
const BYTES_PER_PASSAGE = 300;

/** About how many bytes downloading the plan takes, before it is downloaded. */
export function estimateBytes(plan: OfflinePlan): number {
  const passages = planKeys(plan).length;
  const verses = planVerses(plan);
  return Math.round(
    (verses.esv + verses.nlt) * BYTES_PER_VERSE + passages * BYTES_PER_PASSAGE,
  );
}

/** "about 60 KB", "about 1.2 MB": rounded so it reads as the estimate it is. */
export function describeBytes(bytes: number): string {
  if (bytes < 10_000) return `about ${Math.max(1, Math.round(bytes / 1000))} KB`;
  if (bytes < 1_000_000) return `about ${Math.round(bytes / 10_000) * 10} KB`;
  return `about ${(bytes / 1_000_000).toFixed(1)} MB`;
}

/** Stored and total passages, verse counts and approximate size for one plan. */
export async function downloadStatusFor(
  plan: OfflinePlan,
  deps: OfflineDeps,
): Promise<DownloadStatus> {
  const keys = planKeys(plan);
  const cache = await deps.openCache();
  const present: string[] = [];
  for (const { key } of keys) {
    const url = absolute(key, deps);
    if (await cache.match(url)) present.push(url);
  }
  return {
    planId: plan.id,
    complete: keys.length > 0 && present.length === keys.length,
    stored: present.length,
    total: keys.length,
    verses: planVerses(plan),
    bytes: await bytesOf(cache, present),
  };
}

/** Verses stored on the device now, per translation, across every plan. */
export async function storedVerseTotalsFrom(deps: OfflineDeps): Promise<VerseTotals> {
  const stored = await storedReferences(await deps.openCache(), deps);
  return { esv: countVerses(stored.esv), nlt: countVerses(stored.nlt) };
}

/**
 * Downloads every passage and linked verse of `planId` in ESV and NLT. Safe to
 * call again after a failure: passages already stored are kept and skipped.
 * Never throws; the result says what happened.
 */
export async function downloadPlanFrom(
  planId: string,
  plans: OfflinePlan[],
  deps: OfflineDeps,
  options: DownloadOptions = {},
): Promise<DownloadResult> {
  const plan = plans.find((candidate) => candidate.id === planId);
  const keys = plan ? planKeys(plan) : [];
  const fail = (
    code: DownloadErrorCode,
    message: string,
    stored = 0,
    failed: string[] = [],
  ): DownloadResult => ({ ok: false, planId, code, message, stored, total: keys.length, failed });

  if (!plan) return fail("unknown_plan", "This plan can't be downloaded.");
  if (plan.invalid.length > 0) {
    return fail("invalid_reference", "This plan has a Bible reference the app can't read.");
  }

  let cache: PassageCache;
  try {
    cache = await deps.openCache();
    await pruneOrphans(cache, plans, deps);
  } catch {
    return fail("storage_unavailable", "This device won't let the app save passages.");
  }

  // The cap counts what is already stored plus this plan, per translation.
  const stored = await storedReferences(cache, deps);
  for (const translation of OFFLINE_TRANSLATIONS) {
    const after = countVerses(new Set([...stored[translation], ...plan.references]));
    if (after > VERSE_CAP) {
      return fail(
        "verse_cap",
        `Downloading this plan would keep ${after} ${LABEL[translation]} verses on this device, ` +
          `over the limit of ${VERSE_CAP}. Remove another download first.`,
      );
    }
  }

  const missing: typeof keys = [];
  for (const entry of keys) {
    if (!(await cache.match(absolute(entry.key, deps)))) missing.push(entry);
  }

  let done = keys.length - missing.length;
  const failed: string[] = [];
  let storageFailed = false;
  options.onProgress?.(done, keys.length);

  const fetchOne = async ({ translation, key }: (typeof keys)[number]) => {
    const url = absolute(key, deps);
    let passage: StoredPassage | null = null;
    try {
      const response = await deps.fetch(url, { cache: "no-store" });
      if (response.status === 200) passage = usablePassage(await response.json(), translation);
    } catch {
      passage = null;
    }
    if (!passage) return false;
    try {
      await cache.put(
        url,
        new Response(JSON.stringify(passage), {
          status: 200,
          headers: { "Content-Type": "application/json; charset=utf-8" },
        }),
      );
    } catch {
      storageFailed = true;
      return false;
    }
    return true;
  };

  // A few at a time. After the first failure no new request starts, so an
  // offline device or a failing API is not hammered; a retry resumes.
  const queue = [...missing];
  const worker = async () => {
    for (let entry = queue.shift(); entry; entry = queue.shift()) {
      if (failed.length > 0) {
        failed.push(`${entry.reference} (${LABEL[entry.translation]})`);
        continue;
      }
      if (await fetchOne(entry)) {
        done += 1;
        options.onProgress?.(done, keys.length);
      } else {
        failed.push(`${entry.reference} (${LABEL[entry.translation]})`);
      }
    }
  };
  const workers = Math.max(1, Math.min(options.concurrency ?? 3, missing.length));
  await Promise.all(Array.from({ length: workers }, worker));

  if (failed.length > 0) {
    return storageFailed
      ? fail("storage_failed", "There isn't room on this device to save the whole plan.", done, failed)
      : fail(
          "fetch_failed",
          "Some passages couldn't be downloaded. Check the connection and try again.",
          done,
          failed,
        );
  }

  const status = await downloadStatusFor(plan, deps);
  if (!status.complete) {
    return fail("storage_failed", "The plan was not saved completely. Try again.", status.stored);
  }
  return {
    ok: true,
    planId,
    stored: status.stored,
    total: status.total,
    verses: status.verses,
    bytes: status.bytes,
  };
}

/**
 * Removes a plan's downloaded passages, keeping any that another fully
 * downloaded plan also uses. Returns how many entries were removed.
 */
export async function removeDownloadFrom(
  planId: string,
  plans: OfflinePlan[],
  deps: OfflineDeps,
): Promise<number> {
  const plan = plans.find((candidate) => candidate.id === planId);
  if (!plan) return 0;
  const cache = await deps.openCache();

  // A shared passage stays only for another plan that is fully downloaded; a
  // partial download of another plan resumes on its next download.
  const keep = new Set<string>();
  for (const other of plans) {
    if (other.id === planId) continue;
    const otherUrls = planKeys(other).map(({ key }) => absolute(key, deps));
    let complete = otherUrls.length > 0;
    for (const url of otherUrls) {
      if (!(await cache.match(url))) {
        complete = false;
        break;
      }
    }
    if (complete) otherUrls.forEach((url) => keep.add(url));
  }

  let removed = 0;
  for (const { key } of planKeys(plan)) {
    const url = absolute(key, deps);
    if (!keep.has(url) && (await cache.delete(url))) removed += 1;
  }
  return removed;
}
