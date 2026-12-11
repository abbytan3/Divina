"use client";

import { useEffect, useRef } from "react";
import { firstName } from "../../lib/account/name";

/**
 * Asked on a device that isn't linked yet when the name already has progress
 * on the server, before anything is synced. Shown over the app, so whatever
 * the reader was doing underneath is kept.
 */
export function WelcomeBack({
  name,
  joining,
  onYes,
  onNo,
}: {
  name: string;
  /** True while the account's progress is being brought in after Yes. */
  joining: boolean;
  onYes: () => void;
  onNo: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, []);

  return (
    <div
      className="overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-back-title"
    >
      <div className="screen">
        <div className="welcome">
          <h2 id="welcome-back-title" ref={heading} tabIndex={-1}>
            Welcome back, {firstName(name)}.
          </h2>
          <p>Continue where you left off?</p>
          <button type="button" className="begin" onClick={onYes} disabled={joining}>
            {joining ? "One moment…" : "Yes, continue"}
          </button>
          <button type="button" className="link-button" onClick={onNo} disabled={joining}>
            No, enter a different name
          </button>
          <p className="privacy">
            Days you have completed on this device are kept and added to your
            progress.
          </p>
        </div>
      </div>
    </div>
  );
}
