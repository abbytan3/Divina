// A small check of the settings functions, with no test framework.
// Run it with: node lib/settings/settings.check.ts   (Node 23.6 or later)
// It prints "settings checks passed" or stops at the first failure.
import assert from "node:assert/strict";
import {
  DEFAULT_SETTINGS,
  isNewerRecord,
  parseSettings,
  readSettings,
  serializeSettings,
  SETTINGS_KEY,
  writeSettings,
  type SettingsStorage,
} from "./settings.ts";

const memory = (initial: string | null = null) => {
  const store = { value: initial };
  const storage: SettingsStorage = {
    getItem: () => store.value,
    setItem: (_key, value) => {
      store.value = value;
    },
  };
  return { store, storage };
};

// Defaults: ESV, version 1.
assert.deepEqual(DEFAULT_SETTINGS, { version: 1, translation: "esv" });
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
assert.equal(writeSettings(a.storage, { version: 1, translation: "nlt" }), true);
assert.equal(readSettings(a.storage).translation, "nlt");

// No storage, or storage that throws, never throws and leaves the defaults.
assert.deepEqual(readSettings(null), DEFAULT_SETTINGS);
assert.equal(writeSettings(null, DEFAULT_SETTINGS), false);
const blocked: SettingsStorage = {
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

console.log("settings checks passed");
