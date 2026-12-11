"use client";

import { useSyncExternalStore } from "react";
import { parseReader, READER_KEY, serializeReader, type Reader } from "../../lib/account/reader";

// Who is reading on this device. Memory is the live value, so the app works
// even when storage is blocked; localStorage keeps it between visits.
let current: Reader | null | undefined;
const listeners = new Set<() => void>();

function read(): Reader | null {
  if (current === undefined) {
    try {
      current = parseReader(window.localStorage.getItem(READER_KEY));
    } catch {
      current = null;
    }
  }
  return current;
}

function onStorage(event: StorageEvent) {
  if (event.key !== null && event.key !== READER_KEY) return;
  current = undefined;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) window.addEventListener("storage", onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", onStorage);
  };
}

/**
 * The reader on this device: undefined until read in the browser (the page is
 * prerendered), null when no name has been entered yet.
 */
export function useReader(): Reader | null | undefined {
  return useSyncExternalStore(subscribe, read, () => undefined);
}

/** The reader right now, outside React. */
export function currentReader(): Reader | null {
  return read();
}

/** Saves the reader, or forgets the name with null. Progress is never touched. */
export function setReader(reader: Reader | null) {
  current = reader;
  try {
    if (reader === null) window.localStorage.removeItem(READER_KEY);
    else window.localStorage.setItem(READER_KEY, serializeReader(reader));
  } catch {
    // Blocked or full storage: the name lasts until the app is closed.
  }
  listeners.forEach((listener) => listener());
}
