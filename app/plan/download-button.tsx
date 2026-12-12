"use client";

import { useCallback, useEffect, useId, useState, useSyncExternalStore } from "react";
import {
  describeBytes,
  downloadPlan,
  downloadStatus,
  OFFLINE_TRANSLATIONS,
  planSizeEstimate,
  removeDownload,
  VERSE_CAP,
  type DownloadResult,
  type DownloadStatus,
} from "../../lib/offline";
import "./download.css";

function subscribeOnline(listener: () => void) {
  window.addEventListener("online", listener);
  window.addEventListener("offline", listener);
  return () => {
    window.removeEventListener("online", listener);
    window.removeEventListener("offline", listener);
  };
}

/** True until the browser says the device is offline. */
function useOnline(): boolean {
  return useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
}

type Phase =
  | { name: "checking" }
  | { name: "idle" }
  | { name: "saving"; done: number; total: number }
  | { name: "failed"; result: Extract<DownloadResult, { ok: false }> }
  | { name: "downloaded"; bytes: number };

// A passage is one reference in both translations, so progress counts references.
const PER_PASSAGE = OFFLINE_TRANSLATIONS.length;

/**
 * Saves a plan's Scripture text (ESV and NLT) on this device so the plan opens
 * without internet. The service worker serves the saved text (app/sw.ts).
 */
export function DownloadButton({
  planId,
  totalDays,
  title = "Read without internet",
  onChange,
  heading: Heading = "h2",
}: {
  planId: string;
  totalDays: number;
  /** Settings lists the card under the plan's name. */
  title?: string;
  /** Called after a plan is downloaded or removed. */
  onChange?: () => void;
  /** The level of the card's title; Settings nests it under its own headings. */
  heading?: "h2" | "h4";
}) {
  const online = useOnline();
  const [phase, setPhase] = useState<Phase>({ name: "checking" });
  const titleId = useId();

  const refresh = useCallback(async () => {
    const status: DownloadStatus | null = await downloadStatus(planId);
    setPhase(status?.complete ? { name: "downloaded", bytes: status.bytes } : { name: "idle" });
  }, [planId]);

  useEffect(() => {
    // Read from the device after the page loads, so the prerendered page matches.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
  }, [refresh]);

  async function start() {
    setPhase({ name: "saving", done: 0, total: 0 });
    const result = await downloadPlan(planId, {
      onProgress: (stored, total) =>
        setPhase({
          name: "saving",
          done: Math.floor(stored / PER_PASSAGE),
          total: Math.round(total / PER_PASSAGE),
        }),
    });
    if (result.ok) {
      setPhase({ name: "downloaded", bytes: result.bytes });
      onChange?.();
    } else setPhase({ name: "failed", result });
  }

  async function remove() {
    await removeDownload(planId);
    await refresh();
    onChange?.();
  }

  const estimate = planSizeEstimate(planId);
  const size = estimate === null ? "a small amount of space" : describeBytes(estimate);
  const overLimit = phase.name === "failed" && phase.result.code === "verse_cap";

  return (
    <section className="download" aria-labelledby={titleId}>
      <Heading id={titleId} className="download-title">
        {title}
      </Heading>

      {phase.name === "downloaded" ? (
        <>
          <p className="download-status" role="status">
            Downloaded. This plan will open without internet.
          </p>
          <p className="download-note">
            Saved on this device: the {totalDays} days of Scripture text in ESV and NLT,{" "}
            {describeBytes(phase.bytes)}.
          </p>
          <button type="button" className="download-quiet" onClick={remove}>
            Remove download
          </button>
        </>
      ) : (
        <>
          <p className="download-note">
            Saves the {totalDays} days of Scripture text in ESV and NLT on this device, using{" "}
            {size}. It stays on this device and is never sent anywhere.
          </p>

          {phase.name === "saving" ? (
            <p className="download-status" role="status">
              {phase.total > 0
                ? `Saving ${phase.done} of ${phase.total} passages`
                : "Getting ready to save"}
            </p>
          ) : (
            <>
              {phase.name === "failed" && (
                <p className="download-problem" role="alert">
                  {overLimit
                    ? `This would keep more than ${VERSE_CAP} verses of one translation on this device. Remove another download first.`
                    : `Saved ${Math.floor(phase.result.stored / PER_PASSAGE)} of ${Math.round(phase.result.total / PER_PASSAGE)} passages. ${phase.result.message}`}
                </p>
              )}
              {!overLimit && (
                <button
                  type="button"
                  className="download-button"
                  disabled={!online || phase.name === "checking"}
                  onClick={start}
                >
                  {phase.name === "failed" ? "Try again" : "Download for offline"}
                </button>
              )}
              {!online && (
                <p className="download-note">
                  You are offline. Connect to the internet to download this plan.
                </p>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}
