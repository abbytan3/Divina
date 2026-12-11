import type { Metadata } from "next";
import { PLAN_DAYS } from "../session/plan";
import { TopBar } from "../ui/top-bar";
import { PlansList } from "./plans-list";

export const metadata: Metadata = { title: "Plans · Divina" };

/** Plans: the plans this reader is doing, read from this device's progress. */
export default function PlansPage() {
  return (
    <main className="page">
      <TopBar title="Plans" />
      <PlansList christmasWeekDays={PLAN_DAYS} />
    </main>
  );
}
