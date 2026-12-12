// A small check of the settings functions, with no test framework.
// Run it with: npm run check:settings   (or node lib/settings/settings.check.mjs)
// Works on Node 20.9 or later. It prints "settings checks passed" or stops at the first failure.
//
// lib/settings is TypeScript that imports .ts files, which Node 20 cannot load. esbuild
// (already a devDependency) bundles the library into memory, the same way
// scripts/check-plans.mjs does. Nothing is written to disk or installed.
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const HERE = path.dirname(fileURLToPath(import.meta.url));

async function loadLibrary() {
  const result = await build({
    stdin: {
      contents: 'export * from "./settings.ts";\n',
      resolveDir: HERE,
      sourcefile: "settings-check.ts",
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
  DEFAULT_SETTINGS,
  editReading,
  isNewerRecord,
  pendingEdits,
  parseSettings,
  readSettings,
  serializeSettings,
  SETTINGS_KEY,
  LEGACY_REMINDER_KEY,
  LEGACY_TEXT_SIZE_KEY,
  writeSettings,
} = await loadLibrary();

const memory = (initial = null) => {
  const store = { value: initial, legacy: {} };
  const storage = {
    getItem: (key) => (key === SETTINGS_KEY ? store.value : (store.legacy[key] ?? null)),
    setItem: (_key, value) => {
      store.value = value;
    },
  };
  return { store, storage };
};

// Defaults: ESV, no verse numbers, medium, light, reminder off; version 1.
assert.deepEqual(DEFAULT_SETTINGS, {
  version: 1,
  translation: "esv",
  verseNumbers: false,
  textSize: "medium",
  theme: "light",
  reminder: { enabled: false, time: "08:00" },
});
assert.equal(SETTINGS_KEY, "divina.settings");

// Missing, junk, wrong shapes and unknown translations all give ESV.
for (const raw of [null, "", "not json", "null", "[]", "42", '{"translation":"web"}', '{"translation":3}']) {
  assert.deepEqual(parseSettings(raw), DEFAULT_SETTINGS, String(raw));
}

// A saved choice round-trips.
assert.equal(parseSettings(serializeSettings({ version: 1, translation: "nlt" })).translation, "nlt");
assert.equal(parseSettings('{"version":1,"translation":"nlt","theme":"dark"}').translation, "nlt");

// Storage: write then read.
const a = memory();
const chosen = {
  version: 1,
  translation: "nlt",
  verseNumbers: true,
  textSize: "large",
  theme: "dark",
  reminder: { enabled: true, time: "21:30" },
};
assert.equal(writeSettings(a.storage, chosen), true);
assert.deepEqual(readSettings(a.storage), chosen);

// Bad values fall back one field at a time.
assert.deepEqual(
  parseSettings(
    '{"translation":"nlt","verseNumbers":"yes","textSize":"huge","theme":"blue","reminder":{"enabled":true,"time":"8:15"}}',
  ),
  { ...DEFAULT_SETTINGS, translation: "nlt" },
);

// The old text size and test-page reminder carry over until the record has its own.
const old = memory('{"version":1,"translation":"nlt"}');
old.store.legacy = {
  [LEGACY_TEXT_SIZE_KEY]: "large",
  [LEGACY_REMINDER_KEY]: '{"enabled":true,"time":"07:30"}',
};
assert.equal(readSettings(old.storage).textSize, "large");
assert.deepEqual(readSettings(old.storage).reminder, { enabled: true, time: "07:30" });
old.store.value = serializeSettings(DEFAULT_SETTINGS);
assert.deepEqual(readSettings(old.storage), DEFAULT_SETTINGS);

// No storage, or storage that throws, never throws and leaves the defaults.
assert.deepEqual(readSettings(null), DEFAULT_SETTINGS);
assert.equal(writeSettings(null, DEFAULT_SETTINGS), false);
const blocked = {
  getItem: () => {
    throw new Error("blocked");
  },
  setItem: () => {
    throw new Error("blocked");
  },
};
assert.deepEqual(readSettings(blocked), DEFAULT_SETTINGS);
assert.equal(writeSettings(blocked, DEFAULT_SETTINGS), false);

// A record from a newer version is not overwritten.
const newer = memory('{"version":2,"translation":"nlt","theme":"dark"}');
assert.equal(isNewerRecord(newer.store.value), true);
assert.equal(writeSettings(newer.storage, DEFAULT_SETTINGS), false);
assert.equal(newer.store.value, '{"version":2,"translation":"nlt","theme":"dark"}');

// Reading settings draft: only real differences count as unsaved changes.
let edits = editReading(DEFAULT_SETTINGS, {}, { textSize: "large" });
assert.deepEqual(edits, { textSize: "large" });
edits = editReading(DEFAULT_SETTINGS, edits, { theme: "dark" });
assert.deepEqual(edits, { textSize: "large", theme: "dark" });
// Back to the saved value: that edit goes, and with none left nothing is dirty.
edits = editReading(DEFAULT_SETTINGS, edits, { textSize: "medium" });
assert.deepEqual(edits, { theme: "dark" });
assert.deepEqual(editReading(DEFAULT_SETTINGS, edits, { theme: "light" }), {});
assert.deepEqual(editReading(DEFAULT_SETTINGS, {}, { verseNumbers: false }), {});
assert.deepEqual(editReading(DEFAULT_SETTINGS, {}, { verseNumbers: true }), { verseNumbers: true });
// Once saved (here or in another tab), an edit is no longer pending.
assert.deepEqual(pendingEdits({ ...DEFAULT_SETTINGS, theme: "dark" }, edits), {});
// Untouched fields are never part of what gets saved.
assert.deepEqual(pendingEdits({ ...DEFAULT_SETTINGS, translation: "nlt" }, edits), { theme: "dark" });

console.log("settings checks passed");
