"use client";

import { useSyncExternalStore } from "react";
import { TopBar } from "../ui/top-bar";
import { ReminderSettings, type ReminderValue } from "./reminder-settings";

// TEMPORARY (T41): a test page for the reminder switch, so the permission
// prompt can be tried on the Vercel preview. T40 phase 2 moves the switch into
// Settings and deletes this page. Nothing links here.

const STORAGE_KEY = "divina.reminder-test";
const DEFAULT_VALUE: ReminderValue = { enabled: false, time: "08:00" };
const TIME_PATTERN = /^([01]\d|2[0-3]):[03]0$/;

const listeners = new Set<() => void>();
// The value once read from this device, so every render sees the same object.
let current: ReminderValue | null = null;

function readValue(): ReminderValue {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "null");
    if (typeof parsed === "object" && parsed !== null) {
      const { enabled, time } = parsed as Record<string, unknown>;
      if (typeof enabled === "boolean" && typeof time === "string" && TIME_PATTERN.test(time)) {
        return { enabled, time };
      }
    }
  } catch {
    // Storage blocked or not valid JSON: use the default.
  }
  return DEFAULT_VALUE;
}

function writeValue(value: ReminderValue): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
  } catch {
    // Storage blocked: the value stays in memory for this visit.
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// The server and the first client render both use the default, so the HTML
// matches; the saved value is read on the client right after.
function getSnapshot(): ReminderValue {
  current ??= readValue();
  return current;
}

function getServerSnapshot(): ReminderValue {
  return DEFAULT_VALUE;
}

function save(next: ReminderValue): void {
  current = next;
  writeValue(next);
  listeners.forEach((listener) => listener());
}

export default function RemindersTestPage() {
  const value = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  return (
    <main className="page">
      <TopBar title="Reminders" />
      <ReminderSettings value={value} onChange={save} />
    </main>
  );
}
