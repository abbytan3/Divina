import type { Ref } from "react";
import type { PlanDay } from "../../lib/progress/progress";

const STATUS_LABEL = {
  complete: "Complete",
  next: "Next",
  upcoming: "Upcoming",
} as const;

/**
 * Every day of the plan with where the reader is. Days already prayed and the
 * next day can be opened; later days wait their turn, and a day whose session
 * hasn't been written yet says so.
 */
export function PlanView({
  title,
  days,
  titles,
  heading,
  onStart,
}: {
  title: string;
  days: PlanDay[];
  /** Scene title by session id. */
  titles: Record<string, string>;
  heading: Ref<HTMLHeadingElement>;
  onStart: (sessionId: string) => void;
}) {
  const completed = days.filter((day) => day.status === "complete").length;

  return (
    <div className="step">
      <p className="step-count">
        {completed} of {days.length} days complete
      </p>
      <h2 ref={heading} tabIndex={-1}>
        {title}
      </h2>
      <ol className="days">
        {days.map(({ day, sessionId, status }) => {
          const sceneTitle = sessionId ? titles[sessionId] : undefined;
          const body = (
            <>
              <span className="day-mark" aria-hidden="true" />
              <span className="day-text">
                <span className="day-name">Day {day}</span>
                <span className="day-title">{sceneTitle ?? "Not written yet"}</span>
              </span>
              <span className="day-status">{STATUS_LABEL[status]}</span>
            </>
          );
          const canOpen = sessionId !== null && status !== "upcoming";
          return (
            <li
              key={day}
              className={`day day-${status}`}
              aria-current={status === "next" ? "step" : undefined}
            >
              {canOpen ? (
                <button
                  type="button"
                  className="day-row"
                  onClick={() => onStart(sessionId)}
                >
                  {body}
                </button>
              ) : (
                <div className="day-row">{body}</div>
              )}
            </li>
          );
        })}
      </ol>
      <p className="day-note">
        Progress is saved on this device first and synced to your name when
        you are online. A day you miss stays here until you pray it.
      </p>
    </div>
  );
}
