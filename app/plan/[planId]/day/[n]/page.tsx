import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AccountGate } from "../../../../account/account-gate";
import { DayReader } from "../../../day-reader";
import { findPlan, planIds } from "../../../plans";

type Params = { params: Promise<{ planId: string; n: string }> };

// Only days that have been written get a page, all built ahead of time.
export const dynamicParams = false;

export function generateStaticParams() {
  return planIds().flatMap((planId) =>
    (findPlan(planId)?.days ?? []).map((day) => ({ planId, n: String(day.day) })),
  );
}

async function find(params: Params["params"]) {
  const { planId, n } = await params;
  const plan = findPlan(planId);
  const day = plan?.days.find((entry) => String(entry.day) === n);
  return plan && day ? { plan, day } : null;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const found = await find(params);
  return {
    title: found ? `Day ${found.day.day} · ${found.plan.title} · Divina` : "Divina",
  };
}

export default async function Page({ params }: Params) {
  const found = await find(params);
  if (!found) notFound();
  const { plan, day } = found;

  return (
    <AccountGate>
      <DayReader
        planId={plan.id}
        planTitle={plan.title}
        totalDays={plan.totalDays}
        sessionIds={plan.days.map((entry) => entry.id)}
        content={day}
      />
    </AccountGate>
  );
}
