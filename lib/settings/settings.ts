// The reader's settings on this device: one small versioned JSON record in
// localStorage under "divina.settings". T40 adds more fields to it (verse
// numbers, text size, theme, reminders). Every call is guarded: storage may be
// missing, blocked, full or hold junk, and the app must keep working without it.
import { TRANSLATIONS, type Translation } from "../plans/types.ts";

export const SETTINGS_KEY = "divina.settings";
export const SETTINGS_VERSION = 1;

export type Settings = {
  version: number;
  /** The translation the reader chose as their default. */
  translation: Translation;
};

export const DEFAULT_SETTINGS: Settings = {
  version: SETTINGS_VERSION,
  translation: "esv",
};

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
    const { translation } = value as Record<string, unknown>;
    return {
      version: SETTINGS_VERSION,
      translation: isTranslation(translation) ? translation : DEFAULT_SETTINGS.translation,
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
    return parseSettings(storage.getItem(SETTINGS_KEY));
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
