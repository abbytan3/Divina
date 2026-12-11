"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { PRIVACY_LINE } from "../account/privacy";
import { setReader, useReader } from "../account/reader-store";
import "./settings.css";

/**
 * Settings, Account: your name, "Use a different name" and the privacy line.
 * Forgetting the name only clears this device's reader record (as "No, enter a
 * different name" does); the next screen asks for a name. No progress is removed.
 */
export function AccountSection() {
  const reader = useReader();
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);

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
              progress stays with that name.
            </p>
            <div className="settings-dialog-actions">
              <button type="button" className="settings-button" onClick={() => setConfirming(false)}>
                Cancel
              </button>
              <button
                type="button"
                className="settings-button settings-primary"
                onClick={() => {
                  setConfirming(false);
                  setReader(null);
                  router.push("/");
                }}
              >
                Continue
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
