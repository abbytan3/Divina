"use client";

import { useSyncExternalStore } from "react";
import { mergeRemotePlan, remotePlanId } from "../../lib/account/sync";
import {
  markComplete,
  mergeProgress,
  serializeProgress,
  type ProgressRecord,
} from "../../lib/progress/progress";
import {
  browserStorage,
  isProgressKey,
  progressKey,
  readProgress,
  writeProgress,
} from "../../lib/progress/storage";

// One record per plan in memory for the whole page. It is the live value: if
// storage is blocked or full, completing a day still counts until the app is
// closed.
const records = new Map<string, ProgressRecord>();
const listeners = new Set<() => void>();
// Told when this page completes a day, so the account can sync it (T34).
const savedListeners = new Set<() => void>();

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
  savedListeners.forEach((listener) => listener());
}

/** Calls the listener each time a day is completed here. Returns an unsubscribe. */
export function onProgressSaved(listener: () => void): () => void {
  savedListeners.add(listener);
  return () => {
    savedListeners.delete(listener);
  };
}

/** Plan ids with a record saved on this device. */
function storedPlanIds(): string[] {
  const ids: string[] = [];
  try {
    const storage = window.localStorage;
    for (let index = 0; index < storage.length; index++) {
      const key = storage.key(index);
      if (key !== null && isProgressKey(key)) ids.push(key.slice(progressKey("").length));
    }
  } catch {
    // Storage blocked: only what is in memory.
  }
  return ids;
}

/**
 * Every plan's progress on this device (in memory and saved), with at least
 * one completed day, to send to the account.
 */
export function deviceProgress(): ProgressRecord[] {
  const storage = browserStorage();
  const planIds = new Set([...records.keys(), ...storedPlanIds()]);
  return [...planIds]
    .map((planId) => mergeProgress(snapshot(planId), readProgress(storage, planId)))
    .filter((record) => record.completed.length > 0);
}

/**
 * Merges plan records from the account into this device (union: nothing is
 * un-completed), saves them where storage allows and updates the screen.
 */
export function mergeServerProgress(plans: readonly unknown[]) {
  const storage = browserStorage();
  let changed = false;
  for (const remote of plans) {
    const planId = remotePlanId(remote);
    if (planId === null) continue;
    const local = mergeProgress(snapshot(planId), readProgress(storage, planId));
    const merged = mergeRemotePlan(local, remote);
    if (serializeProgress(merged) === serializeProgress(snapshot(planId))) continue;
    records.set(planId, merged);
    writeProgress(storage, merged);
    changed = true;
  }
  if (changed) notify();
}
