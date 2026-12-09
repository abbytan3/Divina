import { loadDevPassage } from "../fixtures/dev/passage";
import type { PassageText } from "./session/passage";
import { planText, loadFirstSession } from "./session/plan";
import { SessionFlow } from "./session/session-flow";

export default async function Home() {
  const session = loadFirstSession();

  // Development only: null in every production build, which shows a placeholder.
  const sample = await loadDevPassage();
  const passage: PassageText | null =
    sample && sample.passage === session.passage
      ? { reference: sample.passage, verses: sample.verses }
      : null;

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
      passage={passage}
    />
  );
}
