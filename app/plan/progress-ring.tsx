"use client";

import { useEffect, useState } from "react";
import { CheckIcon } from "./icons";

const RADIUS = 20;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

// How far down the page the reader has scrolled, from 0 to 1.
function scrolled(): number {
  const room = document.documentElement.scrollHeight - window.innerHeight;
  if (room <= 0) return 1;
  return Math.min(1, Math.max(0, window.scrollY / room));
}

/**
 * A ring fixed at the bottom right that fills as the reader scrolls through
 * the day, with a tick once the day is complete.
 */
export function ProgressRing({ complete }: { complete: boolean }) {
  const [fraction, setFraction] = useState(0);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        setFraction(scrolled());
      });
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    // The page grows when the passage opens or loads.
    const resize = new ResizeObserver(update);
    resize.observe(document.body);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      resize.disconnect();
    };
  }, []);

  const shown = complete ? 1 : fraction;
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
