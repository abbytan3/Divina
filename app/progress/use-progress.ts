"use client";

import { useSyncExternalStore } from "react";
import {
  markComplete,
  mergeProgress,
  type ProgressRecord,
} from "../../lib/progress/progress";
import {
  browserStorage,
  isProgressKey,
  readProgress,
  writeProgress,
} from "../../lib/progress/storage";

// One record per plan in memory for the whole page. It is the live value: if
// storage is blocked or full, completing a day still counts until the app is
// closed.
const records = new Map<string, ProgressRecord>();
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
}

function snapshot(planId: string): ProgressRecord {
  let record = records.get(planId);
  if (!record) {
    record = readProgress(browserStorage(), planId);
    records.set(planId, record);
  }
  return record;
}

// The page is prerendered and served from the offline cache, so the server
// can't know this device's progress. Null means "not read yet".
function serverSnapshot(): ProgressRecord | null {
  return null;
}

function onStorage(event: StorageEvent) {
  // Another tab saved progress (or storage was cleared); merge so nothing is lost.
  if (event.key !== null && !isProgressKey(event.key)) return;
  const storage = browserStorage();
  for (const [planId, record] of records) {
    records.set(planId, mergeProgress(record, readProgress(storage, planId)));
  }
  notify();
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) window.addEventListener("storage", onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", onStorage);
  };
}

/** This plan's progress on this device, or null until read in the browser. */
export function useProgress(planId: string): ProgressRecord | null {
  return useSyncExternalStore(subscribe, () => snapshot(planId), serverSnapshot);
}

/** Marks a session complete in memory and, when storage allows, on the device. */
export function completeSession(planId: string, sessionId: string) {
  const storage = browserStorage();
  // Start from what is saved too, in case another tab finished a day meanwhile.
  const latest = mergeProgress(snapshot(planId), readProgress(storage, planId));
  const record = markComplete(latest, sessionId, new Date());
  records.set(planId, record);
  writeProgress(storage, record);
  notify();
}
