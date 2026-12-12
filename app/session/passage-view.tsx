"use client";

import { useSettings } from "../../lib/settings/use-settings";
import { ShortAttribution } from "../bible/short-attribution";
import { VerseText } from "../bible/verse-text";
import type { PassageState } from "./use-passage";

// The text comes from /api/passage. While it loads, or if it can't, show a quiet
// message, and never any Bible text from anywhere else.
export function PassageView({
  reference,
  state,
  onRetry,
  hideReference = false,
}: {
  reference: string;
  state: PassageState;
  onRetry: () => void;
  /** True where the reference is already shown, e.g. on the plan's passage card. */
  hideReference?: boolean;
}) {
  const { verseNumbers } = useSettings();

  return (
    <section className="passage" aria-label={reference}>
      {!hideReference && <h3 className="reference">{reference}</h3>}
      {state.status === "ready" ? (
        <>
          {((verseNumbers && state.passage.numberedText) || state.passage.text)
            .split(/\n\s*\n/)
            .map((paragraph, index) => (
              <p key={index} className="verses">
                <VerseText text={paragraph} />
              </p>
            ))}
          <ShortAttribution
            // The API response carries its translation; use-passage asks for ESV.
            translation={"translation" in state.passage && state.passage.translation === "nlt" ? "nlt" : "esv"}
            className="attribution"
          />
        </>
      ) : state.status === "failed" ? (
        <>
          <p className="placeholder" role="status">
            The passage could not be loaded. You may be offline. You can try
            again, or open your own Bible to {reference} and read it slowly.
          </p>
          <button type="button" className="nav-button retry" onClick={onRetry}>
            Try again
          </button>
        </>
      ) : (
        <p className="placeholder" role="status">
          Loading the passage…
        </p>
      )}
    </section>
  );
}
