"use client";

import { useCallback, useEffect, useState } from "react";
import { listPlanDownloads } from "../../lib/offline";
import { DownloadButton } from "../plan/download-button";

export type OfflinePlanSummary = { id: string; title: string; totalDays: number };

/** Settings, Offline: the plans saved on this device and the ones that can be. */
export function OfflineSection({ plans }: { plans: OfflinePlanSummary[] }) {
  // Null until the device's downloads have been read.
  const [downloaded, setDownloaded] = useState<Set<string> | null>(null);

  const refresh = useCallback(async () => {
    const statuses = await listPlanDownloads();
    setDownloaded(new Set(statuses.filter((s) => s.complete).map((s) => s.planId)));
  }, []);

  useEffect(() => {
    // Read from the device after the page loads, so the prerendered page matches.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
  }, [refresh]);

  const group = (id: string, heading: string, saved: boolean, empty: string) => {
    const shown = plans.filter((plan) => downloaded?.has(plan.id) === saved);
    return (
      <div className="settings-group" role="group" aria-labelledby={id}>
        <h3 id={id} className="settings-label">
          {heading}
        </h3>
        {shown.length === 0 ? (
          <p className="settings-empty">{empty}</p>
        ) : (
          shown.map((plan) => (
            <DownloadButton
              key={plan.id}
              planId={plan.id}
              totalDays={plan.totalDays}
              title={plan.title}
              heading="h4"
              onChange={refresh}
            />
          ))
        )}
      </div>
    );
  };

  return (
    <section className="settings-section" aria-labelledby="settings-offline">
      <h2 id="settings-offline" className="settings-heading">
        Offline
      </h2>
      {downloaded !== null && (
        <>
          {group("settings-downloaded", "My downloaded plans", true, "Nothing downloaded yet.")}
          {group("settings-to-download", "Plans to download", false, "Every plan is downloaded.")}
        </>
      )}
    </section>
  );
}
