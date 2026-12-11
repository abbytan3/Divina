"use client";

import { useRef, useState, type CSSProperties } from "react";
import { Logo } from "../ui/logo";
import "./opening.css";

const TITLE = "Divina";
const TAGLINE =
  "Devotionals with Lectio Divina — the slow, prayerful reading of Scripture.";

// Typing pace, in ms. The rest of the timeline is in opening.css and starts
// after the tagline has finished (about 2.3s), so change both together.
const TITLE_START = 150;
const TITLE_STEP = 80;
const TAGLINE_START = 800;
const TAGLINE_STEP = 18;

// How long the logo takes to reach the top bar (matches the CSS transition).
const LEAVE_MS = 650;
const LEAVE_MS_REDUCED = 400;

/**
 * Each character fades in on its own delay, so the words "type out" with CSS
 * alone and the text never reflows. Screen readers get the whole line at once.
 */
function Typed({ text, start, step }: { text: string; start: number; step: number }) {
  return (
    <>
      <span className="visually-hidden">{text}</span>
      <span aria-hidden="true">
        {Array.from(text, (char, index) => (
          <span
            key={index}
            className="opening-char"
            style={{ "--delay": `${start + index * step}ms` } as CSSProperties}
          >
            {char}
          </span>
        ))}
      </span>
    </>
  );
}

/**
 * The opening: the name and tagline type out, slide away, and the logo fades
 * in. "Go to Home" carries the logo to its place in the Home top bar (the
 * element marked data-home-logo) and fades the cream away to reveal Home,
 * which is already rendered underneath. Under Reduce Motion it is all fades.
 */
export function Opening({ onDone }: { onDone: () => void }) {
  const [leaving, setLeaving] = useState(false);
  const mover = useRef<HTMLSpanElement>(null);

  function goHome() {
    if (leaving) return;
    setLeaving(true);

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const target = document.querySelector("[data-home-logo]");
    const logo = mover.current;
    if (!reduced && logo && target) {
      const from = logo.getBoundingClientRect();
      const to = target.getBoundingClientRect();
      const dx = to.left + to.width / 2 - (from.left + from.width / 2);
      const dy = to.top + to.height / 2 - (from.top + from.height / 2);
      logo.style.transform = `translate(${dx}px, ${dy}px) scale(${to.width / from.width})`;
    }
    window.setTimeout(onDone, reduced ? LEAVE_MS_REDUCED : LEAVE_MS);
  }

  return (
    <div className={leaving ? "opening opening-leaving" : "opening"}>
      <div className="opening-words">
        <h1 className="opening-title">
          <Typed text={TITLE} start={TITLE_START} step={TITLE_STEP} />
        </h1>
        <p className="opening-tagline">
          <Typed text={TAGLINE} start={TAGLINE_START} step={TAGLINE_STEP} />
        </p>
      </div>
      <div className="opening-logo">
        <span className="opening-logo-mover" ref={mover}>
          <Logo className="opening-logo-image" size={192} />
        </span>
      </div>
      <button type="button" className="opening-go" onClick={goHome}>
        Go to Home
      </button>
    </div>
  );
}
