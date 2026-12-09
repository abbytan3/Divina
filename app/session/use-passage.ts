import { useEffect, useState } from "react";

/** What GET /api/passage returns on success. */
export type PassageText = {
  reference: string;
  text: string;
  /** Copyright notice the publisher requires next to the text. */
  attribution: string;
};

export type PassageState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; passage: PassageText }
  | { status: "failed" };

function isPassageText(value: unknown): value is PassageText {
  if (typeof value !== "object" || value === null) return false;
  const { reference, text, attribution } = value as Record<string, unknown>;
  return (
    typeof reference === "string" &&
    typeof text === "string" &&
    text.trim() !== "" &&
    typeof attribution === "string"
  );
}

async function fetchPassage(reference: string): Promise<PassageText> {
  // ESV for now; the translation switch is a later task.
  const query = new URLSearchParams({ reference, translation: "esv" });
  const response = await fetch(`/api/passage?${query}`);
  if (!response.ok) throw new Error("passage request failed");
  const body: unknown = await response.json();
  if (!isPassageText(body)) throw new Error("passage response was not usable");
  return body;
}

/**
 * Loads the passage once `enabled` turns true, then keeps it, so going back to
 * the Read step doesn't ask again. `retry` tries again after a failure.
 */
export function usePassage(reference: string, enabled: boolean) {
  const [state, setState] = useState<PassageState>({ status: "idle" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let current = true;
    fetchPassage(reference).then(
      (passage) => current && setState({ status: "ready", passage }),
      () => current && setState({ status: "failed" }),
    );
    return () => {
      current = false;
    };
  }, [reference, enabled, attempt]);

  const retry = () => {
    setState({ status: "loading" });
    setAttempt((n) => n + 1);
  };

  // Until the first answer arrives an enabled hook is loading, not idle.
  const shown: PassageState =
    enabled && state.status === "idle" ? { status: "loading" } : state;
  return { state: shown, retry };
}
