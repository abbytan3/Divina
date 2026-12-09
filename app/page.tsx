import { loadFirstSession, planText } from "./session/plan";
import { SessionFlow } from "./session/session-flow";

export default function Home() {
  const session = loadFirstSession();

  return (
    <SessionFlow
      content={{
        sceneTitle: session.sceneTitle,
        reference: session.passage,
        openingPrayer: planText(session.openingPrayer),
        meditationPrompt: planText(session.meditationPrompt),
        closingPrayer: planText(session.closingPrayer),
        furtherInvitation: planText(session.furtherInvitation),
      }}
    />
  );
}
