"use client";

import { useId, useState, useSyncExternalStore } from "react";
import { minutesToTime } from "../../lib/reminders/reminders";
import { useReader } from "../account/reader-store";
import "./reminder-settings.css";

// Daily reminder switch and time. Self-contained: T40 places it and keeps
// `value`. Permission is asked only when the reader taps the switch.

export type ReminderValue = { enabled: boolean; /** "HH:MM", on the hour or half hour. */ time: string };

type Props = { value: ReminderValue; onChange: (value: ReminderValue) => void };

const VAPID_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";
const TIMES = Array.from({ length: 48 }, (_, i) => minutesToTime(i * 30));

function label(time: string): string {
  const [h, m] = time.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}

function keyBytes(base64Url: string): Uint8Array<ArrayBuffer> {
  const padded = base64Url.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(base64Url.length / 4) * 4, "=");
  const raw = atob(padded);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function supported(): boolean {
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window && VAPID_KEY !== "";
}

function subscribeOnline(listener: () => void) {
  window.addEventListener("online", listener);
  window.addEventListener("offline", listener);
  return () => {
    window.removeEventListener("online", listener);
    window.removeEventListener("offline", listener);
  };
}
const noop = () => () => {};

type Note = "saved" | "error" | "dismissed" | null;

async function post(body: unknown): Promise<boolean> {
  try {
    const response = await fetch("/api/reminders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    return response.ok;
  } catch {
    return false;
  }
}

/** Deletes the reminder saved for `name`. False when offline or the server failed. */
export function removeReminder(name: string): Promise<boolean> {
  return post({ name, enabled: false });
}

// getRegistration, not ready: ready never settles where no worker is registered.
async function deviceSubscription(): Promise<PushSubscription | null> {
  try {
    const registration = await navigator.serviceWorker?.getRegistration();
    return (await registration?.pushManager?.getSubscription()) ?? null;
  } catch {
    return null;
  }
}

export async function hasDeviceSubscription(): Promise<boolean> {
  return (await deviceSubscription()) !== null;
}

export async function unsubscribeDevice(): Promise<void> {
  await (await deviceSubscription())?.unsubscribe().catch(() => false);
}

export function ReminderSettings({ value, onChange }: Props) {
  const id = useId();
  const reader = useReader();
  const ready = useSyncExternalStore(noop, () => true, () => false);
  const canPush = useSyncExternalStore(noop, supported, () => true);
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note>(null);
  const [denied, setDenied] = useState(false);

  const permissionDenied =
    denied || (ready && canPush && typeof Notification !== "undefined" && Notification.permission === "denied" && !value.enabled);
  const noName = ready && !reader;
  const blocked = !ready || !canPush || permissionDenied || noName || !online || busy;
  const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

  async function turnOn() {
    if (!reader) return;
    setBusy(true);
    setNote(null);
    let created = false;
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        if (permission === "denied") setDenied(true);
        else setNote("dismissed");
        return;
      }
      const registration = await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_KEY) });
        created = true;
      }
      const ok = await post({ name: reader.name, enabled: true, time: value.time, timeZone: zone(), subscription: subscription.toJSON() });
      if (!ok) {
        if (created) await subscription.unsubscribe().catch(() => false);
        setNote("error");
        return;
      }
      onChange({ enabled: true, time: value.time });
      setNote("saved");
    } catch {
      setNote("error");
    } finally {
      setBusy(false);
    }
  }

  async function turnOff() {
    if (!reader) return;
    setBusy(true);
    setNote(null);
    try {
      if (!(await removeReminder(reader.name))) {
        setNote("error");
        return;
      }
      await unsubscribeDevice();
      onChange({ enabled: false, time: value.time });
      setNote("saved");
    } catch {
      setNote("error");
    } finally {
      setBusy(false);
    }
  }

  async function changeTime(time: string) {
    if (!reader) return;
    if (!value.enabled) {
      onChange({ enabled: false, time });
      return;
    }
    setBusy(true);
    setNote(null);
    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      if (!subscription || !(await post({ name: reader.name, enabled: true, time, timeZone: zone(), subscription: subscription.toJSON() }))) {
        setNote("error");
        return;
      }
      onChange({ enabled: true, time });
      setNote("saved");
    } catch {
      setNote("error");
    } finally {
      setBusy(false);
    }
  }

  let hint: string | null = null;
  if (ready && !canPush) hint = "Add Divina to your Home Screen to turn on reminders.";
  else if (noName) hint = "Enter your name on the Home screen first, so your reminder can follow your progress.";
  else if (permissionDenied) hint = "Notifications are turned off for Divina. You can turn them on in your phone’s Settings.";
  else if (ready && !online) hint = "You’re offline. You can change your reminder when you’re back online.";
  else if (note === "error") hint = "Your reminder couldn’t be saved just now. Please try again.";
  else if (note === "dismissed") hint = "Reminders need permission to send notifications. You can try again whenever you like.";
  else if (note === "saved") hint = value.enabled ? "Saved. A gentle reminder will arrive at this time each day." : "Saved. Reminders are off.";

  return (
    <section className="reminder" aria-labelledby={`${id}-title`}>
      <div className="reminder-row">
        <span id={`${id}-title`} className="reminder-label">Daily reminder</span>
        <button
          type="button"
          role="switch"
          aria-checked={value.enabled}
          aria-labelledby={`${id}-title`}
          className="reminder-switch"
          disabled={blocked && !(value.enabled && ready && canPush && online && !busy && !!reader)}
          onClick={() => void (value.enabled ? turnOff() : turnOn())}
        />
      </div>
      <div className="reminder-row reminder-time">
        <label htmlFor={`${id}-time`} className="reminder-label">Time</label>
        <select id={`${id}-time`} value={value.time} disabled={busy || (value.enabled && (!online || !canPush))} onChange={(e) => void changeTime(e.target.value)}>
          {TIMES.map((t) => (
            <option key={t} value={t}>{label(t)}</option>
          ))}
        </select>
      </div>
      {hint && (
        <p className="reminder-hint" role="status">{hint}</p>
      )}
    </section>
  );
}
