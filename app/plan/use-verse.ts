"use client";

import { useEffect, useState } from "react";
import type { Translation } from "../../lib/plans/types";

/** What GET /api/passage returns on success, as this sheet uses it. */
export type VerseText = {
  reference: string;
  text: string;
  /** The short credit, "ESV" or "NLT". */
  attribution: string;
};

export type VerseState =
  | { status: "loading" }
  | { status: "ready"; verse: VerseText }
  | { status: "failed" };

// Only verses that loaded are kept, so a failure can be tried again.
// Module-level: a verse opened once stays available while the page is open,
// including after the service worker has gone offline.
const loaded = new Map<string, VerseText>();

function keyOf(reference: string, translation: Translation): string {
  return `${translation}|${reference}`;
}

function usable(value: unknown, translation: Translation): value is VerseText & { translation: string } {
  if (typeof value !== "object" || value === null) return false;
  const body = value as Record<string, unknown>;
  // The server echoes the translation it used. Anything else (WEB, a
  // different translation) is refused, so only the asked-for text can show.
  return (
    body.translation === translation &&
    typeof body.reference === "string" &&
    typeof body.text === "string" &&
    body.text.trim() !== "" &&
    typeof body.attribution === "string"
  );
}

async function fetchVerse(reference: string, translation: Translation, signal: AbortSignal): Promise<VerseText> {
  const query = new URLSearchParams({ reference, translation });
  const response = await fetch(`/api/passage?${query}`, { signal });
  if (!response.ok) throw new Error("verse request failed");
  const body: unknown = await response.json();
  if (!usable(body, translation)) throw new Error("verse response was not usable");
  return { reference: body.reference, text: body.text, attribution: body.attribution };
}

/**
 * Loads one linked verse in the given translation once `enabled` is true.
 * `retry` tries again after a failure. A loaded verse is kept in memory.
 */
export function useVerse(reference: string, translation: Translation, enabled: boolean) {
  const key = keyOf(reference, translation);
  const [answer, setAnswer] = useState<{ key: string; state: VerseState } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled || loaded.has(key)) return;
    const controller = new AbortController();
    fetchVerse(reference, translation, controller.signal).then(
      (verse) => {
        loaded.set(key, verse);
        if (!controller.signal.aborted) setAnswer({ key, state: { status: "ready", verse } });
      },
      () => {
        if (!controller.signal.aborted) setAnswer({ key, state: { status: "failed" } });
      },
    );
    return () => controller.abort();
  }, [key, reference, translation, enabled, attempt]);

  const retry = () => {
    setAnswer(null);
    setAttempt((count) => count + 1);
  };

  // A verse already loaded shows at once; otherwise an enabled hook is loading
  // until its answer for this key arrives.
  const cached = loaded.get(key);
  const state: VerseState = cached
    ? { status: "ready", verse: cached }
    : answer?.key === key
      ? answer.state
      : { status: "loading" };
  return { state, retry };
}
