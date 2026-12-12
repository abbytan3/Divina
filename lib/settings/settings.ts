// The reader's settings on this device: one small versioned JSON record in
// localStorage under "divina.settings". Every call is guarded: storage may be
// missing, blocked, full or hold junk, and the app must keep working without it.
import { TRANSLATIONS, type Translation } from "../plans/types.ts";

export const SETTINGS_KEY = "divina.settings";
export const SETTINGS_VERSION = 1;

export const TEXT_SIZES = ["small", "medium", "large"] as const;
export type TextSize = (typeof TEXT_SIZES)[number];

export const THEMES = ["light", "dark"] as const;
export type Theme = (typeof THEMES)[number];

export type ReminderPreference = { enabled: boolean; /** "HH:MM", on the hour or half hour. */ time: string };

export type Settings = {
  version: number;
  /** The translation the reader chose as their default. */
  translation: Translation;
  verseNumbers: boolean;
  textSize: TextSize;
  theme: Theme;
  reminder: ReminderPreference;
};

export const DEFAULT_SETTINGS: Settings = {
  version: SETTINGS_VERSION,
  translation: "esv",
  verseNumbers: false,
  textSize: "medium",
  theme: "light",
  reminder: { enabled: false, time: "08:00" },
};

/** Where T12's text size and T41's test page kept their values, before T40. */
export const LEGACY_TEXT_SIZE_KEY = "divina.textSize";
export const LEGACY_REMINDER_KEY = "divina.reminder-test";

export type SettingsStorage = Pick<Storage, "getItem" | "setItem">;

/** The browser's localStorage, or null where there is none or it is blocked. */
export function browserSettingsStorage(): SettingsStorage | null {
  try {
    // Even reading window.localStorage can throw a SecurityError.
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

function isTranslation(value: unknown): value is Translation {
  return typeof value === "string" && (TRANSLATIONS as readonly string[]).includes(value);
}

function oneOf<T extends string>(allowed: readonly T[], value: unknown, fallback: T): T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

function parseReminder(value: unknown): ReminderPreference {
  if (typeof value !== "object" || value === null) return DEFAULT_SETTINGS.reminder;
  const { enabled, time } = value as Record<string, unknown>;
  if (typeof enabled !== "boolean" || typeof time !== "string" || !/^([01]\d|2[0-3]):[03]0$/.test(time)) {
    return DEFAULT_SETTINGS.reminder;
  }
  return { enabled, time };
}

function parseJson(raw: string | null): unknown {
  try {
    return raw === null ? null : JSON.parse(raw);
  } catch {
    return null;
  }
}

/**
 * Reads a saved record. Missing, corrupt or unknown values fall back to the
 * defaults field by field. A record from a newer version is read as far as it
 * is understood.
 */
export function parseSettings(raw: string | null): Settings {
  if (raw === null) return DEFAULT_SETTINGS;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null || Array.isArray(value)) return DEFAULT_SETTINGS;
    const { translation, verseNumbers, textSize, theme, reminder } = value as Record<string, unknown>;
    return {
      version: SETTINGS_VERSION,
      translation: isTranslation(translation) ? translation : DEFAULT_SETTINGS.translation,
      verseNumbers: typeof verseNumbers === "boolean" ? verseNumbers : DEFAULT_SETTINGS.verseNumbers,
      textSize: oneOf(TEXT_SIZES, textSize, DEFAULT_SETTINGS.textSize),
      theme: oneOf(THEMES, theme, DEFAULT_SETTINGS.theme),
      reminder: parseReminder(reminder),
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function serializeSettings(settings: Settings): string {
  return JSON.stringify({ ...settings, version: SETTINGS_VERSION });
}

/** True when saved JSON came from a newer version that this code must not overwrite. */
export function isNewerRecord(raw: string | null): boolean {
  if (raw === null) return false;
  try {
    const value: unknown = JSON.parse(raw);
    const version = (value as { version?: unknown } | null)?.version;
    return typeof version === "number" && version > SETTINGS_VERSION;
  } catch {
    return false;
  }
}

export function readSettings(storage: SettingsStorage | null): Settings {
  if (!storage) return DEFAULT_SETTINGS;
  try {
    const raw = storage.getItem(SETTINGS_KEY);
    const saved = parseJson(raw) as { textSize?: unknown; reminder?: unknown } | null;
    let settings = parseSettings(raw);
    // Carried over until the record has its own value.
    if (saved?.textSize === undefined) {
      const textSize = oneOf(TEXT_SIZES, storage.getItem(LEGACY_TEXT_SIZE_KEY), settings.textSize);
      settings = { ...settings, textSize };
    }
    if (saved?.reminder === undefined) {
      const reminder = parseReminder(parseJson(storage.getItem(LEGACY_REMINDER_KEY)));
      settings = { ...settings, reminder };
    }
    return settings;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

/** True when the record was saved; false leaves it only in memory. */
export function writeSettings(storage: SettingsStorage | null, settings: Settings): boolean {
  if (!storage) return false;
  try {
    if (isNewerRecord(storage.getItem(SETTINGS_KEY))) return false;
    storage.setItem(SETTINGS_KEY, serializeSettings(settings));
    return true;
  } catch {
    return false;
  }
}

// ---- Unsaved reading settings (/settings) ----------------------------------

/** The settings the Reading section edits and saves together. */
export type ReadingSettings = Pick<Settings, "translation" | "verseNumbers" | "textSize" | "theme">;

/** Only the fields the reader has changed, so the others follow the saved values. */
export type ReadingEdits = Partial<ReadingSettings>;

/** The edits that differ from what is saved. Empty means there is nothing to save. */
export function pendingEdits(saved: ReadingSettings, edits: ReadingEdits): ReadingEdits {
  return Object.fromEntries(
    Object.entries(edits).filter(([key, value]) => saved[key as keyof ReadingSettings] !== value),
  );
}

/** The edits after one more choice. Choosing the saved value again drops that edit. */
export function editReading(saved: ReadingSettings, edits: ReadingEdits, change: ReadingEdits): ReadingEdits {
  return pendingEdits(saved, { ...edits, ...change });
}

// ---- The live value for the page --------------------------------------------

let current: Settings | null = null;
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
}

/** The settings now. Read from storage the first time, then kept in memory. */
export function getSettings(): Settings {
  if (current === null) current = readSettings(browserSettingsStorage());
  return current;
}

/** Merges changes into the settings and saves them. The change shows even if saving fails. */
export function setSettings(changes: Partial<Omit<Settings, "version">>): void {
  const next = { ...getSettings(), ...changes };
  current = next;
  writeSettings(browserSettingsStorage(), next);
  notify();
}

/** Calls `listener` when the settings change, here or in another tab. Returns the unsubscribe. */
export function subscribeSettings(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== SETTINGS_KEY) return;
    current = readSettings(browserSettingsStorage());
    listener();
  };
  if (typeof window !== "undefined") window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    if (typeof window !== "undefined") window.removeEventListener("storage", onStorage);
  };
}
