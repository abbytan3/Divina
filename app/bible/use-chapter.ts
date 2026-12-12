import { useEffect, useState } from "react";
import type { Translation } from "../../lib/plans/types";

export type FailureReason = "network" | "not_configured" | "other";

export type ChapterState =
  | { status: "loading" }
  | { status: "ready"; text: string; numberedText?: string }
  | { status: "failed"; reason: FailureReason };

type Settled = { id: string; state: Exclude<ChapterState, { status: "loading" }> };

async function load(
  reference: string,
  translation: Translation,
  signal: AbortSignal,
): Promise<Settled["state"]> {
  let response: Response;
  try {
    const query = new URLSearchParams({ reference, translation });
    response = await fetch(`/api/passage?${query}`, { signal });
  } catch {
    // No connection, or the request was cancelled (the caller ignores that case).
    return { status: "failed", reason: "network" };
  }
  if (response.status === 503) return { status: "failed", reason: "not_configured" };
  if (!response.ok) return { status: "failed", reason: "other" };

  try {
    const body: unknown = await response.json();
    const text =
      typeof body === "object" && body !== null && "text" in body
        ? (body as { text: unknown }).text
        : undefined;
    const numbered = (body as { numberedText?: unknown }).numberedText;
    if (typeof text === "string" && text.trim() !== "") {
      return {
        status: "ready",
        text,
        numberedText: typeof numbered === "string" ? numbered : undefined,
      };
    }
  } catch {
    // Falls through to the failure below.
  }
  return { status: "failed", reason: "other" };
}

/**
 * Loads one whole chapter from GET /api/passage. Nothing is kept: a new
 * chapter, translation or retry starts a fresh request.
 */
export function useChapter(reference: string, translation: Translation) {
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<Settled | null>(null);
  const id = `${translation}|${reference}|${attempt}`;

  useEffect(() => {
    const controller = new AbortController();
    load(reference, translation, controller.signal).then((state) => {
      if (!controller.signal.aborted) setSettled({ id, state });
    });
    return () => controller.abort();
  }, [reference, translation, id]);

  const state: ChapterState = settled?.id === id ? settled.state : { status: "loading" };
  return { state, retry: () => setAttempt((count) => count + 1) };
}
