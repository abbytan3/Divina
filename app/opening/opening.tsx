"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Logo } from "../ui/logo";
import { OpeningName } from "./opening-name";
import "./opening.css";

const TITLE = "Divina";
const TAGLINE =
  "Devotionals with Lectio Divina — the slow, prayerful reading of Scripture.";

// Typing pace, in ms. The rest of the timeline is in opening.css and starts
// after the tagline has finished (about 3.9s), so change both together.
// Slow on purpose: the reader has time to read the tagline before it goes.
const TITLE_START = 300;
const TITLE_STEP = 150;
const TAGLINE_START = 1500;
const TAGLINE_STEP = 32;

// Matched to the CSS transitions: the logo's flight (opening.css, 1.2s) and the plain fade.
const FLY_MS = 1200;
const FADE_MS = 400;
// After the name is entered, the keyboard closes and the logo settles first.
const SETTLE_MS = 350;
// A short beat with the logo at the centre before it moves on later launches.
const HOLD_MS = 120;
// If CSS animations never report (very old browsers), carry on anyway.
const READY_FALLBACK_MS = 6_000;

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
 * The opening over Home. First launch (no name on this device): the name and
 * tagline type out and glide away, the logo fades in, and a name field
 * appears under it. With a saved name (`short`): just the logo. Once a name is set and nothing is waiting on
 * the reader (canLeave), the logo moves to its place in the Home top bar
 * (data-home-logo) while the cream fades to reveal Home underneath. Under
 * Reduce Motion, or with no top bar to land on, it simply fades.
 */
export function Opening({
  askName,
  canLeave,
  short,
  instant,
  initialName,
  onSubmitName,
  onDone,
}: {
  /** No name on this device; undefined until read in the browser. */
  askName: boolean | undefined;
  canLeave: boolean;
  /** A name is saved on this device: the logo only (see opening.css). */
  short: boolean;
  /** Shown again after the opening finished (the name was forgotten): no intro. */
  instant: boolean;
  initialName: string;
  onSubmitName: (name: string) => Promise<void>;
  onDone: () => void;
}) {
  const [startedInstant] = useState(instant);
  const [ready, setReady] = useState(instant);
  const [leaving, setLeaving] = useState<"fly" | "fade" | null>(null);
  // Once the field has been needed it stays until the opening goes.
  const [fieldNeeded, setFieldNeeded] = useState(false);
  if (askName === true && !fieldNeeded) setFieldNeeded(true);
  // Until the browser has read the name, the field is in place (hidden by CSS
  // in short mode), so the logo never jumps when it turns out to be needed.
  const showField = fieldNeeded || askName !== false;

  const logoBox = useRef<HTMLDivElement>(null);
  const mover = useRef<HTMLSpanElement>(null);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  }, [onDone]);

  // Ready once the logo has faded in, which may be before React loaded.
  useEffect(() => {
    if (ready) return;
    const fallback = window.setTimeout(() => setReady(true), READY_FALLBACK_MS);
    const animations = logoBox.current?.getAnimations?.() ?? [];
    Promise.all(animations.map((animation) => animation.finished)).then(
      () => setReady(true),
      () => {},
    );
    return () => window.clearTimeout(fallback);
  }, [ready]);

  useEffect(() => {
    if (!ready || !canLeave || leaving) return;
    const timer = window.setTimeout(
      () => {
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const target = document.querySelector("[data-home-logo]");
        const logo = mover.current;
        if (reduced || !logo || !target) {
          setLeaving("fade");
          window.setTimeout(() => done.current(), FADE_MS);
          return;
        }
        const from = logo.getBoundingClientRect();
        const to = target.getBoundingClientRect();
        const dx = to.left + to.width / 2 - (from.left + from.width / 2);
        const dy = to.top + to.height / 2 - (from.top + from.height / 2);
        logo.style.transform = `translate(${dx}px, ${dy}px) scale(${to.width / from.width})`;
        setLeaving("fly");
        window.setTimeout(() => done.current(), FLY_MS);
      },
      fieldNeeded ? SETTLE_MS : HOLD_MS,
    );
    return () => window.clearTimeout(timer);
  }, [ready, canLeave, leaving, fieldNeeded]);

  const className = [
    "opening",
    short && "opening-short",
    startedInstant && "opening-instant",
    leaving && "opening-leaving",
    leaving && `opening-${leaving}`,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={className}>
      <div className="opening-words">
        <h1 className="opening-title">
          <Typed text={TITLE} start={TITLE_START} step={TITLE_STEP} />
        </h1>
        <p className="opening-tagline">
          <Typed text={TAGLINE} start={TAGLINE_START} step={TAGLINE_STEP} />
        </p>
      </div>
      <div className="opening-stage">
        <div className="opening-logo" ref={logoBox}>
          <span className="opening-logo-mover" ref={mover}>
            <Logo className="opening-logo-image" size={192} />
          </span>
        </div>
        {showField && (
          <OpeningName
            initialName={initialName}
            needed={fieldNeeded}
            onSubmit={onSubmitName}
          />
        )}
      </div>
    </div>
  );
}
