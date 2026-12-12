// Check for content updates (T20): a corrected session reaches the device,
// completed days stay complete, and downloaded passages are not lost.
//
// A correction reaches an installed app with no code of its own, because of
// settings this check guards:
//   - each commit gives the saved pages a new revision, so the new service
//     worker saves them again (app/serwist/[path]/route.ts);
//   - that worker takes over at once (skipWaiting, clientsClaim);
//   - online, a page load uses the network's answer (navigationPreload, which
//     Serwist's precache takes before its saved copy);
//   - in-app navigations kept from an older build are refused by Next, because
//     the build id differs, so it must not be fixed with generateBuildId.
//
//   node scripts/check-content-updates.mjs      (Node 20.9 or later)
//
// The progress and download parts run the real code with a fake network and fake
// storage. The service worker settings are only read from the source, so this
// does not replace trying an installed app on a phone.

import assert from "node:assert/strict";
import { build } from "esbuild";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// Node 20 cannot load TypeScript; bundle what is checked, in memory (as check-plans.mjs does).
async function loadCode() {
  const result = await build({
    stdin: {
      contents: [
        'export * from "./lib/offline/download.ts";',
        'export { passageKey } from "./lib/offline/keys.ts";',
        'export * from "./lib/progress/progress.ts";',
      ].join("\n"),
      resolveDir: REPO_ROOT,
      sourcefile: "content-updates-check.ts",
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

const lib = await loadCode();
const ORIGIN = "https://divina.example";

// ---- What gets a correction onto the device ----

const source = (file) => readFile(path.join(REPO_ROOT, file), "utf8");
const worker = await source("app/sw.ts");
for (const setting of ["skipWaiting", "clientsClaim", "navigationPreload"]) {
  assert.match(worker, new RegExp(`\\b${setting}: true`), `app/sw.ts needs ${setting}: true`);
}
assert.doesNotMatch(worker, /caches\.delete\(PASSAGE_CACHE\)/, "downloaded passages must be kept");

const route = await source("app/serwist/[path]/route.ts");
assert.match(route, /VERCEL_GIT_COMMIT_SHA/, "saved pages need a revision per commit");
assert.match(route, /APP_PAGES\.map\(\(url\) => \(\{ url, revision \}\)\)/);
assert.match(route, /`\/plan\/\$\{planId\}\/day\//, "day pages must be saved for offline");

assert.doesNotMatch(await source("next.config.ts"), /generateBuildId/);

// ---- Corrections to the real plan ----

const plan = JSON.parse(
  await readFile(path.join(REPO_ROOT, "content", "plans", "christmas-week.json"), "utf8"),
);
const corrected = (change) => {
  const copy = structuredClone(plan);
  change(copy.sessions[0]);
  return copy;
};

// Completed days stay complete: progress is keyed by session id, not by text.
const done = lib.markComplete(lib.emptyProgress(plan.id), plan.sessions[0].id, new Date());
const textFix = corrected((session) => (session.sceneTitle += " (corrected)"));
const days = lib.planDays(
  textFix.sessions.map((session) => session.id),
  7,
  lib.parseProgress(lib.serializeProgress(done), plan.id),
);
assert.equal(days[0].status, "complete");
assert.equal(days[1].status, "next");

// A fake device and Bible API.
const stored = new Map();
const fetched = [];
let online = true;
const deps = {
  origin: ORIGIN,
  openCache: async () => ({
    match: async (url) => stored.get(String(url))?.clone(),
    put: async (url, response) => void stored.set(String(url), response),
    delete: async (request) => stored.delete(request.url ?? String(request)),
    keys: async () => [...stored.keys()].map((url) => ({ url })),
  }),
  fetch: async (url) => {
    if (!online) throw new TypeError("offline");
    fetched.push(url);
    const query = new URL(url).searchParams;
    return Response.json({
      reference: query.get("reference"),
      translation: query.get("translation"),
      text: "Some text.",
      attribution: "Credit.",
    });
  },
};
const download = (version) =>
  lib.downloadPlanFrom(plan.id, [lib.toOfflinePlan(version)], deps);
const status = (version) => lib.downloadStatusFor(lib.toOfflinePlan(version), deps);
const urlFor = (reference) => new URL(lib.passageKey(reference, "esv"), ORIGIN).href;

assert.equal((await download(plan)).ok, true);
const all = stored.size;

// A correction to the wording leaves the download complete.
assert.equal((await status(textFix)).complete, true);

// A corrected passage or linked verse makes the download stale.
const corrections = {
  passage: corrected((session) => (session.passage = "Luke 1:26-37")),
  "linked verse": corrected((session) => (session.linkedVerses[0] = "Isaiah 9:6")),
};
for (const [name, version] of Object.entries(corrections)) {
  assert.equal((await status(version)).complete, false, name);
}

// The Download button fails offline without losing anything that is still wanted.
const fixed = corrections.passage;
online = false;
assert.equal((await download(fixed)).ok, false);
assert.equal((await status(fixed)).stored, all - 2);

// Back online it fetches only the corrected passage, in both translations.
online = true;
fetched.length = 0;
assert.equal((await download(fixed)).ok, true);
assert.equal(fetched.length, 2);
assert.equal(stored.size, all);
assert.equal((await status(fixed)).complete, true);
assert.ok(!stored.has(urlFor(plan.sessions[0].passage)), "the replaced passage is dropped");

console.log("content update checks passed");
