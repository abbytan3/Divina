"use client";

import { useEffect, useRef, useState } from "react";
import { firstName } from "../../lib/account/name";
import {
  emptyProgress,
  nextDay,
  planDays,
} from "../../lib/progress/progress";
import { useReader } from "../account/reader-store";
import { PlanView } from "../progress/plan-view";
import { completeSession, useProgress } from "../progress/use-progress";
import { TextSizeSetting } from "../text-size-setting";
import { PassageView } from "./passage-view";
import { STAGES, type StageId } from "./stages";
import { usePassage } from "./use-passage";

export type SessionContent = {
  /** The stable session id, e.g. "christmas-week-01". Progress is keyed by it. */
  id: string;
  day: number;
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

export function SessionFlow({
  planId,
  planTitle,
  totalDays,
  sessions,
}: {
  /** The plan's id, e.g. "christmas-week". Its progress is saved under it. */
  planId: string;
  planTitle: string;
  totalDays: number;
  /** In reading order; may be fewer than totalDays while the plan is written. */
  sessions: SessionContent[];
}) {
  // Null until this device's progress has been read in the browser.
  const progress = useProgress(planId);
  const reader = useReader();
  const days = planDays(
    sessions.map((session) => session.id),
    totalDays,
    progress ?? emptyProgress(planId),
  );
  const upNext = nextDay(days);
  const nextId = upNext?.sessionId ?? null;

  const [view, setView] = useState<"session" | "plan">("session");
  const [index, setIndex] = useState(0);
  const [sessionId, setSessionId] = useState(sessions[0].id);
  const content =
    sessions.find((session) => session.id === sessionId) ?? sessions[0];

  // Asked for once the reader leaves Arrive, so opening the app costs no request.
  const { state: passage, retry } = usePassage(
    content.reference,
    view === "session" && index > 0,
  );
  // Kept here, not in the Meditate step, so the notes survive going back and forth.
  // They are not saved anywhere yet.
  const [notes, setNotes] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const started = useRef(false);

  const stage = STAGES[index];
  const id: StageId = stage.id;

  // Move focus to the new screen's heading and start at the top of the page.
  // Skipped on first load so the page doesn't steal focus when it opens.
  useEffect(() => {
    if (!started.current) {
      started.current = true;
      return;
    }
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [index, view, sessionId]);

  const start = (id: string) => {
    // Notes belong to one day's session.
    if (id !== sessionId) setNotes("");
    setSessionId(id);
    setView("session");
    setIndex(1);
  };
  const back = () => setIndex((i) => Math.max(0, i - 1));
  const next = () => {
    const to = Math.min(STAGES.length - 1, index + 1);
    // Reaching Finish completes the day, even if the app is closed right after.
    if (STAGES[to].id === "finish") completeSession(planId, content.id);
    setIndex(to);
  };

  if (view === "plan") {
    return (
      <main className="screen screen-steps">
        <PlanView
          title={planTitle}
          days={days}
          titles={Object.fromEntries(
            sessions.map((session) => [session.id, session.sceneTitle]),
          )}
          heading={heading}
          onStart={start}
        />
        <nav className="step-nav" aria-label="Plan">
          <button
            type="button"
            className="nav-button"
            onClick={() => setView("session")}
          >
            Back
          </button>
        </nav>
      </main>
    );
  }

  return (
    <main className={id === "arrive" ? "screen" : "screen screen-steps"}>
      {id === "arrive" ? (
        <div className="welcome">
          <h1 ref={heading} tabIndex={-1}>
            Divina
          </h1>
          {reader && <p className="greeting">Welcome, {firstName(reader.name)}.</p>}
          <p>
            A quiet space to pray with scripture. Take a breath, and begin when
            you are ready.
          </p>
          {progress === null ? (
            // Holds the space until progress is read, so the label never
            // shows the wrong day first.
            <button type="button" className="begin begin-pending" disabled>
              Continue
            </button>
          ) : upNext === null ? (
            <p className="arrive-note">
              You have prayed all {days.length} days of {planTitle}. You can
              pray any of them again.
            </p>
          ) : nextId === null ? (
            <p className="arrive-note">
              Day {upNext.day} of {days.length} is not ready yet. Please come
              back soon.
            </p>
          ) : (
            <button
              type="button"
              className="begin"
              onClick={() => start(nextId)}
            >
              Continue · Day {upNext.day} of {days.length}
            </button>
          )}
          <button
            type="button"
            className="link-button"
            onClick={() => setView("plan")}
          >
            See all {days.length} days
          </button>
        </div>
      ) : (
        <div className="step">
          <p className="step-count">
            Day {content.day} · {content.sceneTitle} · Step {index + 1} of{" "}
            {STAGES.length}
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
              <p className="day-done" role="status">
                Day {content.day} of {days.length} is complete.
              </p>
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
