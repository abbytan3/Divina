"use client";

import { useEffect, useRef, useState } from "react";
import { TextSizeSetting } from "../text-size-setting";
import { PassageView } from "./passage-view";
import { STAGES, type StageId } from "./stages";
import { usePassage } from "./use-passage";

export type SessionContent = {
  sceneTitle: string;
  reference: string;
  openingPrayer: string;
  meditationPrompt: string;
  closingPrayer: string;
  furtherInvitation: string;
};

// Plan text separates paragraphs with a blank line.
function Paragraphs({ text, className }: { text: string; className?: string }) {
  return text
    .split(/\n\s*\n/)
    .map((paragraph, index) => (
      <p key={index} className={className}>
        {paragraph}
      </p>
    ));
}

export function SessionFlow({ content }: { content: SessionContent }) {
  const [index, setIndex] = useState(0);
  // Asked for once the reader leaves Arrive, so opening the app costs no request.
  const { state: passage, retry } = usePassage(content.reference, index > 0);
  // Kept here, not in the Meditate step, so the notes survive going back and forth.
  // They are not saved anywhere yet.
  const [notes, setNotes] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const started = useRef(false);

  const stage = STAGES[index];
  const id: StageId = stage.id;

  // Move focus to the new step's heading and start at the top of the page.
  // Skipped on first load so the page doesn't steal focus when it opens.
  useEffect(() => {
    if (!started.current) {
      started.current = true;
      return;
    }
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [index]);

  const back = () => setIndex((i) => Math.max(0, i - 1));
  const next = () => setIndex((i) => Math.min(STAGES.length - 1, i + 1));

  return (
    <main className={id === "arrive" ? "screen" : "screen screen-steps"}>
      {id === "arrive" ? (
        <div className="welcome">
          <h1 ref={heading} tabIndex={-1}>
            Divina
          </h1>
          <p>
            A quiet space to pray with scripture. Take a breath, and begin when
            you are ready.
          </p>
          <button type="button" className="begin" onClick={next}>
            Begin
          </button>
        </div>
      ) : (
        <div className="step">
          <p className="step-count">
            {content.sceneTitle} · Step {index + 1} of {STAGES.length}
          </p>
          <h2 ref={heading} tabIndex={-1}>
            {stage.label}
          </h2>

          {id === "read" && (
            <>
              <h3 className="part">Opening prayer</h3>
              <Paragraphs text={content.openingPrayer} className="prayer" />
              <PassageView
                reference={content.reference}
                state={passage}
                onRetry={retry}
              />
            </>
          )}

          {id === "meditate" && (
            <>
              <Paragraphs text={content.meditationPrompt} />
              <label className="notes">
                <span>Notes (optional)</span>
                <textarea
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  rows={6}
                  placeholder="Anything you noticed or want to remember"
                />
              </label>
            </>
          )}

          {id === "pray" && (
            <>
              <h3 className="part">Closing prayer</h3>
              <Paragraphs text={content.closingPrayer} className="prayer" />
              <p className="pause">
                Stay here a little while in quiet. There is nothing to do.
              </p>
            </>
          )}

          {id === "finish" && (
            <>
              <Paragraphs text={content.furtherInvitation} />
              <p className="pause">Thank you for spending this time.</p>
            </>
          )}
        </div>
      )}

      {id === "arrive" && <TextSizeSetting />}

      {id !== "arrive" && (
        <nav className="step-nav" aria-label="Session steps">
          <button type="button" className="nav-button" onClick={back}>
            Back
          </button>
          {id === "finish" ? (
            <button
              type="button"
              className="nav-button primary"
              onClick={() => setIndex(0)}
            >
              Back to start
            </button>
          ) : (
            <button type="button" className="nav-button primary" onClick={next}>
              Next
            </button>
          )}
        </nav>
      )}
    </main>
  );
}
