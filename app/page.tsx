import { AccountGate } from "./account/account-gate";
import { loadPlan, PLAN_DAYS, planText } from "./session/plan";
import { SessionFlow } from "./session/session-flow";

export default function Home() {
  const plan = loadPlan();

  return (
    <AccountGate>
      <SessionFlow
        planId={plan.id}
        planTitle={plan.title}
        totalDays={PLAN_DAYS}
        sessions={plan.sessions.map((session) => ({
          id: session.id,
          day: session.day,
          sceneTitle: session.sceneTitle,
          reference: session.passage,
          openingPrayer: planText(session.openingPrayer),
          meditationPrompt: planText(session.meditationPrompt),
          closingPrayer: planText(session.closingPrayer),
          furtherInvitation: planText(session.furtherInvitation),
        }))}
      />
    </AccountGate>
  );
}
