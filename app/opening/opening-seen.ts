"use client";

import { useSyncExternalStore } from "react";
import { OPENING_SEEN_KEY } from "./opening-seen-script";

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function readSeen() {
  return document.documentElement.dataset.openingSeen === "1";
}

/** True once the opening has been watched on this device. False on the server. */
export function useOpeningSeen(): boolean {
  return useSyncExternalStore(subscribe, readSeen, () => false);
}

export function markOpeningSeen() {
  document.documentElement.dataset.openingSeen = "1";
  try {
    localStorage.setItem(OPENING_SEEN_KEY, "1");
  } catch {
    // Storage can be blocked; the opening then plays again next launch.
  }
  listeners.forEach((listener) => listener());
}
