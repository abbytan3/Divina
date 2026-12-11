"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { emptyProgress, planDays } from "../../lib/progress/progress";
import { completeSession, useProgress } from "../progress/use-progress";
import { usePassage } from "../session/use-passage";
import { CloseIcon } from "./icons";
import { PassageCard } from "./passage-card";
import type { DayContent } from "./plans";
import { ProgressRing } from "./progress-ring";
import "./plan.css";

const DEVOTIONAL_PLACEHOLDER = "A short devotional for this day is coming soon.";

// Plan text separates paragraphs with a blank line.
function Paragraphs({ text, className }: { text: string; className?: string }) {
  return text.split(/\n\s*\n/).map((paragraph, index) => (
    <p key={index} className={className}>
      {paragraph}
    </p>
  ));
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = `section-${title.toLowerCase().replace(/\W+/g, "-")}`;
  return (
    <section className="reader-section card" aria-labelledby={id}>
      <h2 id={id} className="section-title">
        {title}
      </h2>
      {children}
    </section>
  );
}

/**
 * One day of a plan as a single quiet scroll: Devotional thought, Read,
 * Meditate, Pray and Rest, then the completion screen. Reaching the completion
 * screen marks the day complete. Later days can't be opened early.
 */
export function DayReader({
  planId,
  planTitle,
  totalDays,
  sessionIds,
  content,
}: {
  planId: string;
  planTitle: string;
  totalDays: number;
  /** Every written session id of the plan, in reading order. */
  sessionIds: string[];
  content: DayContent;
}) {
  // Null until this device's progress has been read in the browser.
  const progress = useProgress(planId);
  const days = planDays(sessionIds, totalDays, progress ?? emptyProgress(planId));
  const today = days[content.day - 1];
  const following = days[content.day] ?? null;
  const open = progress !== null && today.status !== "upcoming";
  const planHref = `/plan/${planId}`;

  // Asked for once the day opens, so the passage is ready when the card opens.
  const { state: passage, retry } = usePassage(content.reference, open);

  // Reaching the completion screen completes the day, even if the app is
  // closed right after.
  const finish = useRef<HTMLElement>(null);
  const [reached, setReached] = useState(false);
  useEffect(() => {
    const target = finish.current;
    if (!open || !target) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        completeSession(planId, content.id);
        setReached(true);
      },
      { threshold: 0.35 },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [open, planId, content.id]);

  if (progress === null) return <main className="screen plan-screen" />;

  if (!open) {
    const upNext = days.find((day) => day.status === "next");
    return (
      <main className="screen plan-screen reader-locked">
        <h1 className="plan-title">Day {content.day} is not open yet</h1>
        <p className="plan-note">
          Days open one at a time.
          {upNext && <> Pray Day {upNext.day} first, and this day will be waiting.</>}
        </p>
        <Link className="start-reading" href={planHref}>
          Back to {planTitle}
        </Link>
      </main>
    );
  }

  return (
    <main className="screen plan-screen reader">
      <header className="reader-head">
        <Link className="reader-close" href={planHref} aria-label={`Close, back to ${planTitle}`}>
          <CloseIcon />
        </Link>
        <p className="plan-day-of">
          Day {content.day} of {days.length} · {content.dateLabel}
        </p>
        <h1 className="reader-title">{content.sceneTitle}</h1>
        <p className="plan-day-ref">{content.reference}</p>
      </header>

      <Section title="Devotional thought">
        {content.devotional ? (
          <Paragraphs text={content.devotional} />
        ) : (
          <p className="soft">{DEVOTIONAL_PLACEHOLDER}</p>
        )}
      </Section>

      <Section title="Read">
        <h3 className="part">Opening prayer</h3>
        <Paragraphs text={content.openingPrayer} className="prayer" />
        <PassageCard reference={content.reference} state={passage} onRetry={retry} />
      </Section>

      <Section title="Meditate">
        <Paragraphs text={content.meditationPrompt} />
      </Section>

      <Section title="Pray">
        <h3 className="part">Closing prayer</h3>
        <Paragraphs text={content.closingPrayer} className="prayer" />
        <div className="invitation">
          <Paragraphs text={content.furtherInvitation} />
        </div>
      </Section>

      <Section title="Rest">
        <p className="soft">Stay here a little while in quiet. There is nothing to do.</p>
        <p className="soft rest-breath">When you are ready, go on.</p>
      </Section>

      <section className="reader-done" ref={finish} aria-labelledby="day-done-title">
        <h2 id="day-done-title" className="reader-title" role={reached ? "status" : undefined}>
          Day {content.day} complete
        </h2>
        <p className="soft">Thank you for spending this time.</p>
        {following === null ? (
          <>
            <p>
              You have prayed all {days.length} days of {planTitle}. You can pray any
              of them again.
            </p>
            <Link className="start-reading" href={planHref}>
              Back to {planTitle}
            </Link>
          </>
        ) : following.sessionId === null ? (
          <>
            <p className="soft">Day {following.day} is not ready yet. Please come back soon.</p>
            <Link className="start-reading" href={planHref}>
              Back to {planTitle}
            </Link>
          </>
        ) : (
          <>
            <Link
              className="start-reading"
              href={`/plan/${planId}/day/${following.day}`}
              // Day N+1 opens once this day is complete.
              aria-disabled={following.status === "upcoming" || undefined}
              onClick={(event) => {
                if (following.status === "upcoming") event.preventDefault();
              }}
            >
              Continue to Day {following.day}
            </Link>
            <Link className="link-quiet" href={planHref}>
              Back to {planTitle}
            </Link>
          </>
        )}
      </section>

      <ProgressRing complete={reached} />
    </main>
  );
}
