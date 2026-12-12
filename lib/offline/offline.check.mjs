// A small check of the offline download code, with no test framework.
// Run it with: npm run check:offline   (or node lib/offline/offline.check.mjs)
// Works on Node 20.9 or later. It prints "offline checks passed" or stops at the first failure.
//
// lib/offline is TypeScript that imports .ts files, which Node 20 cannot load. esbuild
// (already a devDependency) bundles the library into memory, the same way
// lib/reminders/reminders.check.mjs and scripts/check-plans.mjs do. Nothing is written to
// disk or installed.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const HERE = path.dirname(fileURLToPath(import.meta.url));

async function loadLibrary() {
  const result = await build({
    stdin: {
      contents: [
        'export { downloadPlanFrom, downloadStatusFor, planReferences, removeDownloadFrom, storedVerseTotalsFrom, toOfflinePlan, usablePassage } from "./download.ts";',
        'export { canonicalReference, normalisePassageUrl, parsePassageKey, passageKey } from "./keys.ts";',
        'export { countVerses, MAX_CHAPTER_VERSES, referenceVerses, VERSE_CAP } from "./verses.ts";',
      ].join("\n"),
      resolveDir: HERE,
      sourcefile: "offline-check.ts",
      loader: "ts",
    },
    bundle: true,
    format: "esm",
    platform: "node",
    write: false,
    logLevel: "silent",
  });
  const code = result.outputFiles[0].text;
  return import(`data:text/javascript;base64,${Buffer.from(code).toString("base64")}`);
}

const {
  downloadPlanFrom,
  downloadStatusFor,
  planReferences,
  removeDownloadFrom,
  storedVerseTotalsFrom,
  toOfflinePlan,
  usablePassage,
  canonicalReference,
  normalisePassageUrl,
  parsePassageKey,
  passageKey,
  countVerses,
  MAX_CHAPTER_VERSES,
  referenceVerses,
  VERSE_CAP,
} = await loadLibrary();

// ---- URL normalisation ----
const LUKE_ESV = "/api/passage?reference=Luke+1%3A26-38&translation=esv";
assert.equal(passageKey("Luke 1:26-38", "esv"), LUKE_ESV);
for (const url of [
  "/api/passage?reference=Luke+1%3A26-38&translation=esv",
  "/api/passage?translation=esv&reference=Luke%201:26-38",
  "/api/passage?translation=esv&reference=%20Luke+1:26-38%20",
  "/api/passage?reference=Luke 1:26–38&translation=esv",
  "https://example.org/api/passage?translation=esv&reference=Luke+1:26-38&x=1",
]) {
  assert.equal(normalisePassageUrl(url), LUKE_ESV, url);
}
assert.equal(normalisePassageUrl("/api/passage?reference=Psalm+103:17&translation=nlt"),
  "/api/passage?reference=Psalms+103%3A17&translation=nlt");
assert.equal(canonicalReference("Luke 2:51-51"), "Luke 2:51");
// WEB, unknown translations, other paths and bad references are never keys.
for (const url of [
  "/api/passage?reference=Luke+1:26-38&translation=web",
  "/api/passage?reference=Luke+1:26-38",
  "/api/passage?reference=Nothing+1:1&translation=esv",
  "/api/passage?translation=esv",
  "/api/account?reference=Luke+1:26-38&translation=esv",
  "/api/passages?reference=Luke+1:26-38&translation=esv",
]) {
  assert.equal(normalisePassageUrl(url), null, url);
}
assert.deepEqual(parsePassageKey(LUKE_ESV), { reference: "Luke 1:26-38", translation: "esv" });

// ---- Verse counting ----
assert.equal(referenceVerses("Luke 1:26-38")?.verses.length, 13);
assert.equal(referenceVerses("Psalm 103:17")?.verses.length, 1);
assert.equal(referenceVerses("Matthew 1:18-2:12")?.verses.length, 8 + 12);
assert.deepEqual(referenceVerses("Psalm 23"), {
  verses: ["Psalms 23:1", "Psalms 23:2", "Psalms 23:3", "Psalms 23:4", "Psalms 23:5", "Psalms 23:6"],
  estimated: 0,
});
// A chapter not in the table over-counts rather than under-counts.
assert.equal(countVerses(["Genesis 1"]), MAX_CHAPTER_VERSES);
assert.equal(countVerses(["Genesis 1:30-2:3"]), MAX_CHAPTER_VERSES - 30 + 1 + 3);
// Overlaps count once; bad references are ignored.
assert.equal(countVerses(["Isaiah 7:14", "Isaiah 7:14", "Isaiah 7:13-15"]), 3);
assert.equal(countVerses(["Psalm 103:17", "Psalms 103:17"]), 1);
assert.equal(countVerses(["nonsense"]), 0);

// ---- The real plan ----
const christmas = JSON.parse(readFileSync(new URL("../../content/plans/christmas-week.json", import.meta.url), "utf-8"));
const christmasOffline = toOfflinePlan(christmas);
assert.deepEqual(christmasOffline.invalid, []);
const christmasVerses = countVerses(christmasOffline.references);
// Every reference counts exactly (no estimated chapter).
for (const reference of christmasOffline.references) {
  assert.equal(referenceVerses(reference)?.estimated, 0, reference);
}
assert.ok(christmasVerses > 80 && christmasVerses <= VERSE_CAP, `Christmas Week has ${christmasVerses} verses`);
// "Isaiah 7:14" appears on Day 1 and Day 3 but is downloaded once.
assert.equal(new Set(christmasOffline.references).size, christmasOffline.references.length);
const bad = planReferences({ sessions: [{ ...christmas.sessions[0], linkedVerses: ["Nowhere 1:1"] }] });
assert.deepEqual(bad.invalid, ["Nowhere 1:1"]);

// ---- usablePassage ----
const good = { reference: "Luke 1:26-38", translation: "esv", text: "In the sixth month…", attribution: "ESV" };
assert.deepEqual(usablePassage(good, "esv"), good);
assert.equal(usablePassage(good, "nlt"), null);
assert.equal(usablePassage({ ...good, translation: "web" }, "esv"), null);
assert.equal(usablePassage({ ...good, text: "  " }, "esv"), null);
assert.equal(usablePassage({ error: { code: "x", message: "y" } }, "esv"), null);
assert.equal(usablePassage(null, "esv"), null);
assert.deepEqual(usablePassage({ ...good, extra: "dropped" }, "esv"), good);
const numbered = { ...good, numberedText: "[26] In the sixth month…" };
assert.deepEqual(usablePassage(numbered, "esv"), numbered);

// ---- Download routine with a fake cache and fetch ----
const ORIGIN = "https://divina.test";

function fakeCache() {
  const entries = new Map();
  const key = (request) =>
    typeof request === "string" ? request : request instanceof URL ? request.href : request.url;
  return {
    entries,
    async match(request) {
      const body = entries.get(key(request));
      return body === undefined ? undefined : new Response(body);
    },
    async put(request, response) {
      entries.set(key(request), await response.text());
    },
    async delete(request) {
      return entries.delete(key(request));
    },
    async keys() {
      return [...entries.keys()].map((url) => new Request(url));
    },
  };
}

const okAnswer = (reference, translation) =>
  Response.json({ reference, translation, text: `${reference} text`, attribution: translation.toUpperCase() });

function deps(cache, rule, calls = []) {
  return {
    openCache: async () => cache,
    origin: ORIGIN,
    async fetch(input) {
      calls.push(input);
      const params = new URL(input).searchParams;
      const result = rule(params.get("reference") ?? "", params.get("translation") ?? "");
      if (result instanceof Error) throw result;
      return result;
    },
  };
}

const small = { id: "small", references: ["Luke 1:26-38", "Isaiah 7:14"], invalid: [] };
const other = { id: "other", references: ["Isaiah 7:14", "Micah 5:2"], invalid: [] };
const plans = [small, other, christmasOffline];

{
  // A full download stores both translations of every reference.
  const cache = fakeCache();
  const progress = [];
  const result = await downloadPlanFrom("small", plans, deps(cache, okAnswer), {
    onProgress: (stored) => progress.push(stored),
  });
  assert.equal(result.ok, true);
  assert.equal(result.stored, 4);
  assert.equal(result.total, 4);
  assert.deepEqual(progress, [0, 1, 2, 3, 4]);
  assert.equal(cache.entries.size, 4);
  const stored = JSON.parse(cache.entries.get(`${ORIGIN}${LUKE_ESV}`) ?? "null");
  assert.deepEqual(stored, { reference: "Luke 1:26-38", translation: "esv", text: "Luke 1:26-38 text", attribution: "ESV" });
  if (result.ok) {
    assert.deepEqual(result.verses, { esv: 14, nlt: 14 });
    assert.ok(result.bytes > 0);
  }
  const status = await downloadStatusFor(small, deps(cache, okAnswer));
  assert.equal(status.complete, true);
  assert.deepEqual(await storedVerseTotalsFrom(deps(cache, okAnswer)), { esv: 14, nlt: 14 });

  // Downloading again fetches nothing.
  const calls = [];
  assert.equal((await downloadPlanFrom("small", plans, deps(cache, okAnswer, calls))).ok, true);
  assert.deepEqual(calls, []);

  // Removing keeps a passage another downloaded plan needs.
  assert.equal((await downloadPlanFrom("other", plans, deps(cache, okAnswer))).ok, true);
  assert.equal(cache.entries.size, 6);
  assert.equal(await removeDownloadFrom("small", plans, deps(cache, okAnswer)), 2);
  assert.equal((await downloadStatusFor(other, deps(cache, okAnswer))).complete, true);
  assert.equal((await downloadStatusFor(small, deps(cache, okAnswer))).complete, false);
  assert.equal(await removeDownloadFrom("other", plans, deps(cache, okAnswer)), 4);
  assert.equal(cache.entries.size, 0);
}

{
  // Error bodies, WEB answers and network failures are never stored; the
  // result reports partial state and a retry fetches only what is missing.
  const cache = fakeCache();
  let failNlt = true;
  const flaky = (reference, translation) => {
    if (translation === "nlt" && failNlt) return Response.json({ error: { code: "upstream_failed" } }, { status: 502 });
    return okAnswer(reference, translation);
  };
  const result = await downloadPlanFrom("small", plans, deps(cache, flaky), { concurrency: 1 });
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.code, "fetch_failed");
    assert.equal(result.stored, 1);
    assert.equal(result.total, 4);
    assert.ok(result.failed.length >= 1);
  }
  for (const body of cache.entries.values()) assert.equal(JSON.parse(body).translation, "esv");
  failNlt = false;
  const calls = [];
  const retry = await downloadPlanFrom("small", plans, deps(cache, flaky, calls), { concurrency: 1 });
  assert.equal(retry.ok, true);
  assert.equal(calls.length, 3);

  // A WEB answer in place of ESV, a 200 error body and a thrown fetch all fail.
  for (const rule of [
    (reference) => Response.json({ reference, translation: "web", text: "x", attribution: "WEB" }),
    () => Response.json({ error: { code: "x" } }),
    () => new TypeError("offline"),
    () => new Response("<html>", { status: 200 }),
  ]) {
    const empty = fakeCache();
    const failed = await downloadPlanFrom("small", plans, deps(empty, rule));
    assert.equal(failed.ok, false);
    assert.equal(empty.entries.size, 0);
  }
}

{
  // The cap: refuse before fetching anything.
  const big = { id: "big", references: ["Psalm 119:1-176", "Psalm 119:1-176", "Isaiah 40:1-31", "Isaiah 1:1-31", "Isaiah 2:1-22", "Isaiah 3:1-26", "Isaiah 5:1-30", "Isaiah 6:1-13", "Isaiah 8:1-22", "Isaiah 10:1-34", "Isaiah 11:1-16", "Isaiah 13:1-22", "Isaiah 14:1-32", "Isaiah 19:1-25", "Isaiah 24:1-23", "Isaiah 28:1-29", "Isaiah 30:1-33", "Isaiah 41:1-29", "Isaiah 42:1-25"], invalid: [] };
  assert.ok(countVerses(big.references) > VERSE_CAP);
  const cache = fakeCache();
  const calls = [];
  const result = await downloadPlanFrom("big", [big], deps(cache, okAnswer, calls));
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.code, "verse_cap");
    assert.match(result.message, /over the limit of 500/);
  }
  assert.deepEqual(calls, []);

  // The cap counts what is already stored for other plans.
  const half = { id: "half", references: ["Psalm 119:1-176", "Isaiah 40:1-31", "Isaiah 1:1-31"], invalid: [] };
  const rest = { id: "rest", references: ["Isaiah 41:1-29", "Isaiah 42:1-25", "Isaiah 30:1-33", "Isaiah 28:1-29", "Isaiah 14:1-32", "Isaiah 10:1-34", "Isaiah 5:1-30", "Isaiah 2:1-22", "Isaiah 3:1-26", "Isaiah 8:1-22", "Isaiah 13:1-22"], invalid: [] };
  assert.ok(countVerses(half.references) <= VERSE_CAP && countVerses(rest.references) <= VERSE_CAP);
  assert.ok(countVerses([...half.references, ...rest.references]) > VERSE_CAP);
  const both = [half, rest];
  assert.equal((await downloadPlanFrom("half", both, deps(cache, okAnswer))).ok, true);
  const refused = await downloadPlanFrom("rest", both, deps(cache, okAnswer));
  assert.equal(refused.ok, false);
  if (!refused.ok) assert.equal(refused.code, "verse_cap");
  await removeDownloadFrom("half", both, deps(cache, okAnswer));
  assert.equal((await downloadPlanFrom("rest", both, deps(cache, okAnswer))).ok, true);
}

{
  // Unknown and invalid plans are refused; entries no plan needs are pruned.
  const cache = fakeCache();
  assert.equal((await downloadPlanFrom("nope", plans, deps(cache, okAnswer))).ok, false);
  const invalid = { id: "invalid", references: ["Luke 1:1"], invalid: ["Nowhere 1:1"] };
  const result = await downloadPlanFrom("invalid", [invalid], deps(cache, okAnswer));
  assert.equal(result.ok || result.code, "invalid_reference");
  await cache.put(`${ORIGIN}/api/passage?reference=Genesis+1&translation=esv`, new Response("{}"));
  assert.equal((await downloadPlanFrom("small", plans, deps(cache, okAnswer))).ok, true);
  assert.equal(cache.entries.size, 4);
}

{
  // Christmas Week downloads in full with a fake API.
  const cache = fakeCache();
  const result = await downloadPlanFrom("christmas-week", plans, deps(cache, okAnswer));
  assert.equal(result.ok, true);
  assert.equal(result.total, christmasOffline.references.length * 2);
}

console.log(`offline checks passed (Christmas Week: ${christmasVerses} verses per translation, ${christmasOffline.references.length} references)`);
