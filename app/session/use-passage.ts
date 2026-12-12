import { useEffect, useState } from "react";
import type { Translation } from "../../lib/plans/types";

/** What GET /api/passage returns on success. */
export type PassageText = {
  reference: string;
  /** The translation that was asked for, so the attribution always matches it. */
  translation: Translation;
  text: string;
  /** The text with "[26]" verse markers; missing on some saved downloads. */
  numberedText?: string;
  /** Copyright notice the publisher requires next to the text. */
  attribution: string;
};

export type PassageState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; passage: PassageText }
  | { status: "failed" };

function isPassageText(value: unknown): value is Omit<PassageText, "translation"> {
  if (typeof value !== "object" || value === null) return false;
  const { reference, text, attribution } = value as Record<string, unknown>;
  return (
    typeof reference === "string" &&
    typeof text === "string" &&
    text.trim() !== "" &&
    typeof attribution === "string"
  );
}

async function fetchPassage(reference: string, translation: Translation): Promise<PassageText> {
  // The same URL T17's offline download caches, so offline it answers from there.
  const query = new URLSearchParams({ reference, translation });
  const response = await fetch(`/api/passage?${query}`);
  if (!response.ok) throw new Error("passage request failed");
  const body: unknown = await response.json();
  if (!isPassageText(body)) throw new Error("passage response was not usable");
  return { ...body, translation };
}

// Each answer remembers which reference and translation it was for, so another
// day or the other translation shows "loading" (or "couldn't load"), never the
// previous text.
type Answer = { reference: string; translation: Translation; state: PassageState };

/**
 * Loads the passage once `enabled` turns true, then keeps it, so going back to
 * the Read step doesn't ask again. Choosing the other translation asks again. `retry` tries again after a failure.
 */
export function usePassage(reference: string, translation: Translation, enabled: boolean) {
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let current = true;
    fetchPassage(reference, translation).then(
      (passage) =>
        current && setAnswer({ reference, translation, state: { status: "ready", passage } }),
      () => current && setAnswer({ reference, translation, state: { status: "failed" } }),
    );
    return () => {
      current = false;
    };
  }, [reference, translation, enabled, attempt]);

  const retry = () => {
    setAnswer(null);
    setAttempt((n) => n + 1);
  };

  // Until the first answer for this reference arrives an enabled hook is
  // loading, not idle.
  const shown: PassageState =
    answer?.reference === reference && answer.translation === translation
      ? answer.state
      : enabled
        ? { status: "loading" }
        : { status: "idle" };
  return { state: shown, retry };
}
