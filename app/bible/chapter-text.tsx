"use client";

import { SHORT_NOTICE } from "../../lib/bible/attribution";
import type { Translation } from "../../lib/plans/types";
import { SHORT_NAME } from "./translation";
import { useChapter } from "./use-chapter";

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
      {state.text.split(/\n\s*\n/).map((paragraph, index) => (
        <p key={index}>{paragraph}</p>
      ))}
      {/* The ESV API terms ask for the letters "ESV" with each quotation; this is
          the API's own short notice, "(ESV)". NLT uses its initials the same way. */}
      <p className="bible-mark">{SHORT_NOTICE[translation]}</p>
    </article>
  );
}
