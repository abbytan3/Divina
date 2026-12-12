import type { Metadata } from "next";
import { findPlan, planIds } from "../plan/plans";
import { TopBar } from "../ui/top-bar";
import { AccountSection } from "./account-section";
import { OfflineSection } from "./offline-section";
import { DailyReminderSection, ReadingSection } from "./preferences";

export const metadata: Metadata = { title: "Settings · Divina" };

export default function SettingsPage() {
  const plans = planIds().flatMap((id) => {
    const plan = findPlan(id);
    return plan ? [{ id, title: plan.title, totalDays: plan.totalDays }] : [];
  });

  return (
    <main className="page">
      <TopBar title="Settings" />
      <div className="settings">
        <ReadingSection />
        <OfflineSection plans={plans} />
        <DailyReminderSection />
        <AccountSection />
      </div>
    </main>
  );
}
