"use client";

import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type TouchEvent,
  type UIEvent,
  type WheelEvent,
} from "react";
import { emptyProgress, planDays } from "../../lib/progress/progress";
import { useSettings } from "../../lib/settings/use-settings";
import { completeSession, useProgress } from "../progress/use-progress";
import { usePassage } from "../session/use-passage";
import { ChevronIcon, CloseIcon } from "./icons";
import { LinkedBackgroundCard, LinkedText } from "./linked-text";
import { PassageCard } from "./passage-card";
import { DAY_SECTIONS, type DayContent } from "./plans";
import { ProgressRing } from "./progress-ring";
import { TranslationSwitch } from "./translation-switch";
import "./plan.css";

const DEVOTIONAL_PLACEHOLDER = "A short devotional for this day is coming soon.";

/** The completion page comes after the five sections. */
const DONE = DAY_SECTIONS.length;
/** How far a finger must pull past the end (or top) of a page to turn it, in px. */
const PULL_DISTANCE = 80;
/** The same for a mouse wheel or trackpad, in px of scrolling past the end. */
const WHEEL_DISTANCE = 240;
/** Wheel events further apart than this start a new gesture. */
const WHEEL_GAP_MS = 250;
/** Matches the page animations in plan.css. */
const TURN_MS = 450;

type Direction = "next" | "prev";
type Pull = { direction: Direction; amount: number } | null;

function atTop(page: HTMLElement): boolean {
  return page.scrollTop <= 1;
}

function atEnd(page: HTMLElement): boolean {
  return page.scrollTop + page.clientHeight >= page.scrollHeight - 2;
}

/**
 * How far through this page the reader has scrolled, 0 to 1. A page with
 * nothing to scroll counts as just begun, so the ring only fills completely on
 * the completion page.
 */
function scrolledWithin(page: HTMLElement): number {
  const room = page.scrollHeight - page.clientHeight;
  if (room <= 0) return 0;
  return Math.min(1, Math.max(0, page.scrollTop / room));
}

// Plan text separates paragraphs with a blank line.
function Paragraphs({ text, className }: { text: string; className?: string }) {
  return text.split(/\n\s*\n/).map((paragraph, index) => (
    <p key={index} className={className}>
      {paragraph}
    </p>
  ));
}

/**
 * One day of a plan as a set of full-screen pages, like the YouVersion plan
 * reader: Devotional thought, Read, Meditate, Pray, Rest, then the completion
 * page. The reader scrolls within a page; a clear pull past its end (or a tap
 * on the hint there) turns to the next page, and a pull down at its top goes
 * back. Reaching the completion page marks the day complete. Later days can't
 * be opened early.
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
  // The reader's default translation, saved on this device; switching it
  // changes the whole session at once.
  const { translation } = useSettings();
  const { state: passage, retry } = usePassage(content.reference, translation, open);

  const [page, setPage] = useState(0);
  const [turn, setTurn] = useState<{ from: number; direction: Direction } | null>(null);
  const [within, setWithin] = useState(0);
  const [pull, setPull] = useState<Pull>(null);
  // Changing this remounts the passage card folded away, so the card is always
  // collapsed when the reader comes back to Read.
  const [passageFold, setPassageFold] = useState(0);
  // The same for the Background card on Meditate.
  const [backgroundFold, setBackgroundFold] = useState(0);

  const pages = useRef<(HTMLDivElement | null)[]>([]);
  const headings = useRef<(HTMLHeadingElement | null)[]>([]);
  const turningUntil = useRef(0);
  const turnTimer = useRef(0);
  const touch = useRef<{ y: number; top: boolean; end: boolean } | null>(null);
  const pullNow = useRef<Pull>(null);
  const wheel = useRef({ last: 0, fromTop: false, fromEnd: false, sum: 0 });

  useEffect(() => () => window.clearTimeout(turnTimer.current), []);

  // The page grows and shrinks without a scroll event when the passage card
  // opens or its text arrives, so re-measure the page then too.
  useEffect(() => {
    const element = pages.current[page];
    if (!element) return;
    const observer = new ResizeObserver(() => setWithin(scrolledWithin(element)));
    observer.observe(element);
    if (element.firstElementChild) observer.observe(element.firstElementChild);
    return () => observer.disconnect();
  }, [page, open]);

  const goTo = (to: number) => {
    if (to < 0 || to > DONE || to === page) return;
    // One page at a time: ignore anything that arrives while a page is turning.
    const now = performance.now();
    if (now < turningUntil.current) return;
    turningUntil.current = now + TURN_MS + 150;

    const direction: Direction = to > page ? "next" : "prev";
    // Forward starts at the top of the new page; back returns to the end of the
    // page the reader just finished.
    const target = pages.current[to];
    if (target) target.scrollTop = direction === "next" ? 0 : target.scrollHeight;

    setTurn({ from: page, direction });
    setPage(to);
    if (to === 1) setPassageFold((n) => n + 1);
    if (to === 2) setBackgroundFold((n) => n + 1);
    setWithin(target ? scrolledWithin(target) : 0);
    pullNow.current = null;
    setPull(null);
    // Reaching the completion page completes the day, even if the app is closed right after.
    // Only the first time through completes the day; a re-read changes nothing.
    if (to === DONE && today.status !== "complete") completeSession(planId, content.id);
    // A short tick where the browser can vibrate (Android). iPhone web apps
    // can't; see docs/decisions.md (T36).
    if ("vibrate" in navigator) navigator.vibrate(10);

    window.clearTimeout(turnTimer.current);
    turnTimer.current = window.setTimeout(() => setTurn(null), TURN_MS);
    requestAnimationFrame(() => headings.current[to]?.focus({ preventScroll: true }));
  };

  const onScroll = (index: number, event: UIEvent<HTMLDivElement>) => {
    if (index !== page) return;
    setWithin(scrolledWithin(event.currentTarget));
  };

  // A pull only counts when the finger went down with the page already at its
  // end (or top), so a fast scroll that runs into the end, or iOS's rubber-band
  // bounce, never turns the page by itself.
  const onTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    const target = event.currentTarget;
    touch.current = { y: event.touches[0].clientY, top: atTop(target), end: atEnd(target) };
  };

  const onTouchMove = (event: TouchEvent<HTMLDivElement>) => {
    const start = touch.current;
    if (!start || event.touches.length !== 1) return;
    const moved = event.touches[0].clientY - start.y;
    let next: Pull = null;
    if (start.end && moved < 0 && page < DONE) next = { direction: "next", amount: -moved };
    else if (start.top && moved > 0 && page > 0) next = { direction: "prev", amount: moved };
    if (next === null && pullNow.current === null) return;
    pullNow.current = next;
    setPull(next);
  };

  const onTouchEnd = () => {
    const done = pullNow.current;
    touch.current = null;
    pullNow.current = null;
    setPull(null);
    if (done && done.amount >= PULL_DISTANCE) goTo(done.direction === "next" ? page + 1 : page - 1);
  };

  // Mouse wheels and trackpads: the same rule, so momentum scrolling that runs
  // into the end of a page doesn't turn it.
  const onWheel = (event: WheelEvent<HTMLDivElement>) => {
    const target = event.currentTarget;
    const state = wheel.current;
    const now = performance.now();
    if (now - state.last > WHEEL_GAP_MS) {
      state.fromTop = atTop(target);
      state.fromEnd = atEnd(target);
      state.sum = 0;
    }
    state.last = now;
    const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
    if (delta > 0 && state.fromEnd && atEnd(target) && page < DONE) state.sum += delta;
    else if (delta < 0 && state.fromTop && atTop(target) && page > 0) state.sum += delta;
    else return;
    if (Math.abs(state.sum) < WHEEL_DISTANCE) return;
    const to = state.sum > 0 ? page + 1 : page - 1;
    state.fromTop = state.fromEnd = false;
    state.sum = 0;
    goTo(to);
  };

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

  const sections: ReactNode[] = [
    content.devotional ? (
      <Paragraphs key="devotional" text={content.devotional} />
    ) : (
      <p key="devotional" className="soft">
        {DEVOTIONAL_PLACEHOLDER}
      </p>
    ),
    <>
      <h3 className="part">Opening prayer</h3>
      <Paragraphs text={content.openingPrayer} className="prayer" />
      <PassageCard
        key={passageFold}
        reference={content.reference}
        state={passage}
        onRetry={retry}
      />
    </>,
    <>
      <Paragraphs text={content.meditationPrompt[translation]} />
      {content.linkedVerses.length > 0 && (
        <div className="linked-verses">
          <p className="linked-verses-label">Linked verses</p>
          <LinkedText
            text={content.linkedVerses.join(", ")}
            linkedVerses={content.linkedVerses}
            translation={translation}
          />
        </div>
      )}
      {content.optionalNotes && (
        <LinkedBackgroundCard
          key={backgroundFold}
          title="Background"
          text={content.optionalNotes[translation]}
          linkedVerses={content.linkedVerses}
          translation={translation}
        />
      )}
    </>,
    <>
      <h3 className="part">Closing prayer</h3>
      <Paragraphs text={content.closingPrayer[translation]} className="prayer" />
      <div className="invitation">
        <Paragraphs text={content.furtherInvitation} />
      </div>
    </>,
    <>
      <p className="soft">Stay here a little while in quiet. There is nothing to do.</p>
      <p className="soft rest-breath">When you are ready, go on.</p>
    </>,
  ];

  const pageClass = (index: number) => {
    if (index === page) return turn ? `reader-page current enter-${turn.direction}` : "reader-page current";
    if (turn && index === turn.from) return `reader-page leave-${turn.direction}`;
    return "reader-page";
  };

  const pullStrength = pull ? Math.min(1, pull.amount / PULL_DISTANCE) : 0;
  const pullReady = pull !== null && pull.amount >= PULL_DISTANCE;
  // "Continue to Meditate" on the sections, "Finish Day 1" on Rest.
  const hintText = (index: number, ready: boolean) => {
    const last = index + 1 === DONE;
    if (ready) return `Release to ${last ? `finish Day ${content.day}` : `go to ${DAY_SECTIONS[index + 1]}`}`;
    return last ? `Finish Day ${content.day}` : `Continue to ${DAY_SECTIONS[index + 1]}`;
  };

  const heading = (index: number, text: string, className: string) => (
    <h2
      ref={(element) => {
        headings.current[index] = element;
      }}
      tabIndex={-1}
      className={className}
    >
      {text}
    </h2>
  );

  return (
    <main className="reader-shell">
      <h1 className="visually-hidden">
        {content.sceneTitle}, Day {content.day} of {days.length}
      </h1>

      {/* A band of page colour, so text scrolling up passes under the close button. */}
      <div className="reader-topbar">
        <Link className="reader-close" href={planHref} aria-label={`Close, back to ${planTitle}`}>
          <CloseIcon />
        </Link>
      </div>

      {pull?.direction === "prev" && page > 0 && (
        <div
          className={pullReady ? "pull-back ready" : "pull-back"}
          style={{ "--pull": pullStrength } as CSSProperties}
          aria-hidden="true"
        >
          <span className="pull-back-arrow">
            <ChevronIcon />
          </span>
          {pullReady ? "Release to go back to" : "Back to"} {DAY_SECTIONS[page - 1]}
        </div>
      )}

      {DAY_SECTIONS.map((title, index) => {
        const pulling = index === page && pull?.direction === "next";
        return (
          <div
            key={title}
            ref={(element) => {
              pages.current[index] = element;
            }}
            className={pageClass(index)}
            inert={index !== page}
            onScroll={(event) => onScroll(index, event)}
            onTouchStart={onTouchStart}
            onTouchMove={onTouchMove}
            onTouchEnd={onTouchEnd}
            onTouchCancel={onTouchEnd}
            onWheel={onWheel}
          >
            <div className="reader-page-inner">
              <header className="reader-page-head">
                {index > 0 && (
                  // For keyboards and screen readers; touch readers pull down instead.
                  <button
                    type="button"
                    className="visually-hidden focusable"
                    onClick={() => goTo(index - 1)}
                  >
                    Back to {DAY_SECTIONS[index - 1]}
                  </button>
                )}
                <p className="plan-day-of">
                  Day {content.day} · {content.sceneTitle}
                </p>
                {index === 1 ? (
                  <div className="reader-head-row">
                    {heading(index, title, "reader-title")}
                    <TranslationSwitch translation={translation} />
                  </div>
                ) : (
                  heading(index, title, "reader-title")
                )}
              </header>

              <div className="reader-page-body">{sections[index]}</div>

              <button
                type="button"
                className={pulling && pullReady ? "continue-hint ready" : "continue-hint"}
                style={{ "--pull": pulling ? pullStrength : 0 } as CSSProperties}
                onClick={() => goTo(index + 1)}
              >
                <span className="continue-arrow" aria-hidden="true">
                  <ChevronIcon />
                </span>
                <span className="continue-text">
                  {hintText(index, pulling && pullReady)}
                </span>
                <span className="continue-how" aria-hidden="true">
                  Pull up or tap
                </span>
              </button>
            </div>
          </div>
        );
      })}

      <div
        ref={(element) => {
          pages.current[DONE] = element;
        }}
        className={pageClass(DONE)}
        inert={DONE !== page}
        onScroll={(event) => onScroll(DONE, event)}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onTouchCancel={onTouchEnd}
        onWheel={onWheel}
      >
        <div className="reader-page-inner reader-done">
          {heading(DONE, `Day ${content.day} complete`, "reader-title")}
          {following === null ? (
            <>
              <p>
                You have completed all {days.length} days of Divina&rsquo;s {planTitle} plan.
              </p>
              <div className="end-actions">
                <Link className="start-reading" href={`${planHref}?day=${days.length}`}>
                  Back to {planTitle}
                </Link>
                <Link className="start-reading secondary" href="/">
                  Back to Home
                </Link>
              </div>
            </>
          ) : following.sessionId === null ? (
            <>
              <p className="soft">Day {following.day} is not ready yet. Please come back soon.</p>
              <div className="end-actions">
                <Link className="start-reading" href={`${planHref}?day=${following.day}`}>
                  Continue to Day {following.day}
                </Link>
              </div>
            </>
          ) : (
            // Continue goes to the plan page, where Day N+1 is the current day.
            <div className="end-actions">
              <Link className="start-reading" href={`${planHref}?day=${following.day}`}>
                Continue to Day {following.day}
              </Link>
            </div>
          )}
          <button type="button" className="visually-hidden focusable" onClick={() => goTo(DONE - 1)}>
            Back to {DAY_SECTIONS[DONE - 1]}
          </button>
        </div>
      </div>

      <ProgressRing
        value={page === DONE ? 1 : (page + within) / DONE}
        complete={page === DONE && today.status === "complete"}
      />
    </main>
  );
}
