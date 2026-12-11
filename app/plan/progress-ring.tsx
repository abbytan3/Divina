import { CheckIcon } from "./icons";

const RADIUS = 20;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/**
 * A ring fixed at the bottom right showing how far through the day the reader
 * is (0 to 1), with a tick once the day is complete.
 */
export function ProgressRing({ value, complete }: { value: number; complete: boolean }) {
  const shown = complete ? 1 : Math.min(1, Math.max(0, value));
  const percent = Math.round(shown * 100);

  return (
    <div
      className={complete ? "progress-ring done" : "progress-ring"}
      role="progressbar"
      aria-label="Progress through this day"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
    >
      <svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">
        <circle className="ring-track" cx="24" cy="24" r={RADIUS} />
        <circle
          className="ring-fill"
          cx="24"
          cy="24"
          r={RADIUS}
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={CIRCUMFERENCE * (1 - shown)}
        />
      </svg>
      {complete && (
        <span className="ring-check">
          <CheckIcon />
        </span>
      )}
    </div>
  );
}
