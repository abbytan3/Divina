"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { firstName } from "../../lib/account/name";
import { emptyProgress, nextDay, planDays, type PlanDay } from "../../lib/progress/progress";
import { useReader } from "../account/reader-store";
import { useProgress } from "../progress/use-progress";
import { DownloadButton } from "./download-button";
import { CheckIcon } from "./icons";
import { DAY_SECTIONS, type DayContent } from "./plans";
import "./plan.css";

type DaySummary = Pick<
  DayContent,
  "id" | "day" | "weekday" | "shortDate" | "dateLabel" | "sceneTitle" | "reference"
>;

// A day can be opened once it is complete or it is the next one. Later days
// wait their turn, and a day not written yet can't be opened at all (T16).
function canOpen(day: PlanDay): boolean {
  return day.sessionId !== null && day.status !== "upcoming";
}

// The day in ?day=…, or null. The server has no address, so it reads null.
function subscribeAddress(listener: () => void) {
  window.addEventListener("popstate", listener);
  return () => window.removeEventListener("popstate", listener);
}

function useAskedDay(): number | null {
  return useSyncExternalStore(
    subscribeAddress,
    () => {
      const day = Number(new URLSearchParams(window.location.search).get("day"));
      return Number.isInteger(day) && day > 0 ? day : null;
    },
    () => null,
  );
}

/**
 * The plan's page: a strip of its days with dates and ticks, the chosen day's
 * sections and a Start Reading button. It opens on the reader's next day.
 */
export function PlanPage({
  planId,
  title,
  totalDays,
  days: content,
}: {
  planId: string;
  title: string;
  totalDays: number;
  days: DaySummary[];
}) {
  // Null until this device's progress has been read in the browser.
  const progress = useProgress(planId);
  const reader = useReader();
  const days = planDays(
    content.map((day) => day.id),
    totalDays,
    progress ?? emptyProgress(planId),
  );
  const upNext = nextDay(days);
  const completed = days.filter((day) => day.status === "complete").length;
  const loaded = progress !== null;

  // A day asked for in the address (?day=3), from a button on the reader's end
  // page. Read after the page loads, so the prerendered page still matches.
  const asked = useAskedDay();
  // Only a day the reader may open is honoured (T16): a locked day falls back.
  const askedOk =
    asked !== null && asked >= 1 && asked <= days.length && canOpen(days[asked - 1]);

  // The reader's choice in the strip. Until they choose: the asked day, else
  // the next day, or the last day once every day is complete.
  const [chosen, setChosen] = useState<number | null>(null);
  const startDay = askedOk ? asked : (upNext?.day ?? days.length);
  const selected = days[(chosen ?? startDay) - 1];
  const selectedContent = content.find((day) => day.id === selected.sessionId);

  // Bring the selected day into view in the strip, without moving the page.
  const strip = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const list = strip.current;
    const item = list?.querySelector<HTMLElement>("[aria-pressed='true']");
    if (!list || !item) return;
    const listBox = list.getBoundingClientRect();
    const itemBox = item.getBoundingClientRect();
    const offset = itemBox.left - listBox.left - (list.clientWidth - itemBox.width) / 2;
    list.scrollTo({ left: list.scrollLeft + offset });
  }, [selected.day, loaded]);

  return (
    <main className="screen plan-screen">
      <header className="plan-head">
        {reader && <p className="plan-greeting">Welcome, {firstName(reader.name)}.</p>}
        <h1 className="plan-title">{title}</h1>
        <p className="plan-meta" hidden={!loaded}>
          {completed} of {days.length} days completed
        </p>
      </header>

      {/* Hidden, not removed, until progress is read, so the wrong day never shows first. */}
      <div className="plan-body" style={loaded ? undefined : { visibility: "hidden" }}>
        <ol className="day-strip" ref={strip} aria-label="Days of the plan">
          {days.map((day) => {
            const entry = content.find((item) => item.id === day.sessionId);
            const complete = day.status === "complete";
            const label = [
              `Day ${day.day}`,
              entry?.dateLabel,
              complete ? "complete" : canOpen(day) ? "next" : "not open yet",
            ]
              .filter(Boolean)
              .join(", ");
            return (
              <li key={day.day}>
                <button
                  type="button"
                  className={`strip-day strip-${day.status}`}
                  aria-pressed={day.day === selected.day}
                  aria-label={label}
                  disabled={!canOpen(day)}
                  onClick={() => setChosen(day.day)}
                >
                  {/* Three lines, the same on every card: DAY 5 / Friday / 25th Dec. */}
                  <span className="strip-name">Day {day.day}</span>
                  <span className="strip-weekday">{entry?.weekday ?? "Soon"}</span>
                  <span className="strip-date">{entry?.shortDate ?? "\u00a0"}</span>
                  {complete && (
                    <span className="strip-mark" aria-hidden="true">
                      <CheckIcon />
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ol>

        <section className="plan-day" aria-labelledby="plan-day-title">
          <p className="plan-day-of">
            Day {selected.day} of {days.length}
            {selectedContent && <> · {selectedContent.dateLabel}</>}
          </p>
          <h2 id="plan-day-title" className="plan-day-title">
            {selectedContent?.sceneTitle ?? "Not written yet"}
          </h2>
          {selectedContent && <p className="plan-day-ref">{selectedContent.reference}</p>}

          {selectedContent && (
            <ul className="plan-checklist card" aria-label="This day's sections">
              {DAY_SECTIONS.map((section) => (
                <li
                  key={section}
                  className={selected.status === "complete" ? "check-done" : undefined}
                >
                  <span className="check-mark" aria-hidden="true">
                    {selected.status === "complete" && <CheckIcon />}
                  </span>
                  {section}
                  {selected.status === "complete" && (
                    <span className="visually-hidden">, done</span>
                  )}
                </li>
              ))}
            </ul>
          )}

          {selectedContent && canOpen(selected) ? (
            <Link className="start-reading" href={`/plan/${planId}/day/${selected.day}`}>
              {selected.status === "complete" ? "Read again" : "Start Reading"}
            </Link>
          ) : (
            <p className="plan-note">
              This day is not ready yet. Please come back soon.
            </p>
          )}
        </section>

        <DownloadButton planId={planId} totalDays={totalDays} />
      </div>
    </main>
  );
}
