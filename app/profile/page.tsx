import type { Metadata } from "next";
import { PLAN_DAYS } from "../session/plan";
import { TopBar } from "../ui/top-bar";
import { ProfileView } from "./profile-view";

export const metadata: Metadata = { title: "Profile · Divina" };

export default function ProfilePage() {
  return (
    <main className="page">
      <TopBar title="Profile" />
      <ProfileView christmasWeekDays={PLAN_DAYS} />
    </main>
  );
}
