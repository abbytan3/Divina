"use client";

import type { Translation } from "../../lib/plans/types";
import { useSettings } from "../../lib/settings/use-settings";
import { ShortAttribution } from "./short-attribution";
import { SHORT_NAME } from "./translation";
import { useChapter } from "./use-chapter";
import { VerseText } from "./verse-text";

// The text comes only from /api/passage. If it can't load, say so gently, and
// never show Bible text from anywhere else.
export function ChapterText({
  reference,
  translation,
}: {
  reference: string;
  translation: Translation;
}) {
  const { state, retry } = useChapter(reference, translation);
  const name = SHORT_NAME[translation];
  const { verseNumbers } = useSettings();

  if (state.status === "loading") {
    return (
      <p className="bible-quiet" role="status">
        Loading…
      </p>
    );
  }

  if (state.status === "failed") {
    return (
      <div className="bible-quiet" role="status">
        <p>
          {state.reason === "not_configured"
            ? `The ${name} is not available right now. You can try the other translation.`
            : "This chapter could not be loaded. You may be offline. When you are connected again, you can try once more."}
        </p>
        <button type="button" className="bible-button" onClick={retry}>
          Try again
        </button>
      </div>
    );
  }

  return (
    <article className="bible-text">
      {((verseNumbers && state.numberedText) || state.text)
        .split(/\n\s*\n/)
        .map((paragraph, index) => (
          <p key={index}>
            <VerseText text={paragraph} />
          </p>
        ))}
      <ShortAttribution translation={translation} className="bible-credit" />
    </article>
  );
}
