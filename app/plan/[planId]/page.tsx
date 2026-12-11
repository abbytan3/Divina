import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AccountGate } from "../../account/account-gate";
import { PlanPage } from "../plan-page";
import { findPlan, planIds } from "../plans";

type Params = { params: Promise<{ planId: string }> };

// Every plan page is built ahead of time, so it can be served from the cache.
export const dynamicParams = false;

export function generateStaticParams() {
  return planIds().map((planId) => ({ planId }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const plan = findPlan((await params).planId);
  return { title: plan ? `${plan.title} · Divina` : "Divina" };
}

export default async function Page({ params }: Params) {
  const plan = findPlan((await params).planId);
  if (!plan) notFound();

  return (
    <AccountGate>
      <PlanPage
        planId={plan.id}
        title={plan.title}
        totalDays={plan.totalDays}
        days={plan.days.map(({ id, day, weekday, shortDate, dateLabel, sceneTitle, reference }) => ({
          id,
          day,
          weekday,
          shortDate,
          dateLabel,
          sceneTitle,
          reference,
        }))}
      />
    </AccountGate>
  );
}
