import type { Metadata } from "next";
import { TopBar } from "../ui/top-bar";
import { AccountSection } from "./account-section";

export const metadata: Metadata = { title: "Settings · Divina" };

export default function SettingsPage() {
  return (
    <main className="page">
      <TopBar title="Settings" />
      <AccountSection />
    </main>
  );
}
