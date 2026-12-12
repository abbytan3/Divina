"use client";

import { useSyncExternalStore } from "react";
import { DEFAULT_SETTINGS, getSettings, subscribeSettings, type Settings } from "./settings";

/**
 * The device's settings. The server and the first client render use the
 * defaults, so the page never mismatches; the saved values arrive right after.
 */
export function useSettings(): Settings {
  return useSyncExternalStore(subscribeSettings, getSettings, () => DEFAULT_SETTINGS);
}
