"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { PRIVACY_LINE } from "../account/privacy";
import { setReader, useReader } from "../account/reader-store";
import { getSettings, setSettings } from "../../lib/settings/settings";
import { hasDeviceSubscription, removeReminder, unsubscribeDevice } from "../reminders/reminder-settings";
import "./settings.css";

/**
 * Settings, Account: your name, "Use a different name" and the privacy line.
 * Forgetting the name only clears this device's reader record (as "No, enter a
 * different name" does); the next screen asks for a name. No progress is removed.
 * A reminder on this device is turned off for the old name first, so the new
 * name starts with reminders off.
 */
export function AccountSection() {
  const reader = useReader();
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  function close() {
    setConfirming(false);
    setFailed(false);
  }

  // `anyway`: the reader chose to switch although the server call failed.
  // Unsubscribing still stops this device receiving the old reminder.
  async function switchName(anyway: boolean) {
    setBusy(true);
    setFailed(false);
    const { reminder } = getSettings();
    // With no reminder on this device there is nothing to turn off, so the
    // switch works offline and another device's reminder is left alone.
    if (reader && (reminder.enabled || (await hasDeviceSubscription()))) {
      if (!anyway && !(await removeReminder(reader.name))) {
        setFailed(true);
        setBusy(false);
        return;
      }
      await unsubscribeDevice();
      setSettings({ reminder: { ...reminder, enabled: false } });
    }
    close();
    setBusy(false);
    setReader(null);
    router.push("/");
  }

  return (
    <section className="settings-section" aria-labelledby="settings-account">
      <h2 id="settings-account" className="settings-heading">Account</h2>
      <p className="settings-label">Your name</p>
      <p>{reader === undefined ? " " : (reader?.name ?? "Not set")}</p>
      <button type="button" className="settings-button" onClick={() => setConfirming(true)}>
        Use a different name
      </button>
      <p className="settings-privacy">{PRIVACY_LINE}</p>

      {confirming && (
        <div className="settings-scrim">
          <div className="settings-dialog" role="dialog" aria-modal="true" aria-labelledby="switch-title">
            <h3 id="switch-title" className="settings-dialog-title">Use a different name?</h3>
            <p>
              This device will forget {reader?.name ?? "your name"} and ask for a name. Your reading
              progress stays with that name. A daily reminder on this device will be turned off.
            </p>
            {failed && (
              <p role="alert">
                The reminder for {reader?.name} couldn’t be turned off. Check your connection and try
                again, or continue anyway. If you continue, that reminder may stay saved.
              </p>
            )}
            <div className="settings-dialog-actions">
              <button type="button" className="settings-button" disabled={busy} onClick={close}>
                Cancel
              </button>
              {failed && (
                <button type="button" className="settings-button" onClick={() => void switchName(true)}>
                  Continue anyway
                </button>
              )}
              <button
                type="button"
                className="settings-button settings-primary"
                disabled={busy}
                onClick={() => void switchName(false)}
              >
                {busy ? "Please wait…" : failed ? "Try again" : "Continue"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
