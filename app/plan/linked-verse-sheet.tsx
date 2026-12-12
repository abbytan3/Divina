"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ShortAttribution } from "../bible/short-attribution";
import type { Translation } from "../../lib/plans/types";
import { useVerse } from "./use-verse";
import "./linked-verse.css";

/**
 * One linked verse in a bottom sheet over the reader. The page underneath
 * doesn't move, so the reader keeps their place. The sheet is portalled to
 * the body, so the reader's page transforms can't shift it. Touch and wheel
 * events stop at the sheet, so the page-turn gesture underneath never fires.
 * Escape, the backdrop and Close all dismiss it.
 */
export function LinkedVerseSheet({
  reference,
  translation,
  onClose,
}: {
  reference: string;
  translation: Translation;
  onClose: () => void;
}) {
  const { state, retry } = useVerse(reference, translation, true);
  const titleId = useId();
  const layer = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);

  // Keyboard and VoiceOver: the rest of the page is inert while the sheet is up,
  // and the heading gets focus so the sheet is read first.
  useEffect(() => {
    const changed: HTMLElement[] = [];
    for (const child of Array.from(document.body.children)) {
      if (child === layer.current || !(child instanceof HTMLElement) || child.inert) continue;
      child.inert = true;
      changed.push(child);
    }
    title.current?.focus({ preventScroll: true });
    return () => {
      for (const element of changed) element.inert = false;
    };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // React's synthetic events bubble through portals, so stop them here.
  const stop = (event: { stopPropagation: () => void }) => event.stopPropagation();

  let body: ReactNode;
  if (state.status === "ready") {
    body = (
      <>
        {state.verse.text.split(/\n\s*\n/).map((paragraph, index) => (
          <p key={index} className="verse-sheet-verses">
            {paragraph}
          </p>
        ))}
        <ShortAttribution translation={translation} className="verse-sheet-credit" />
      </>
    );
  } else if (state.status === "failed") {
    body = (
      <div className="verse-sheet-quiet" role="status">
        <p>This passage couldn&rsquo;t load. You may be offline. Try again when you are connected.</p>
        <button type="button" className="verse-sheet-retry" onClick={retry}>
          Try again
        </button>
      </div>
    );
  } else {
    body = (
      <p className="verse-sheet-quiet" role="status">
        Loading the passage…
      </p>
    );
  }

  return createPortal(
    <div ref={layer} className="verse-sheet-layer">
      <div className="verse-sheet-backdrop" aria-hidden="true" onClick={onClose} />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="verse-sheet"
        onTouchStart={stop}
        onTouchMove={stop}
        onTouchEnd={stop}
        onTouchCancel={stop}
        onWheel={stop}
      >
        <div className="verse-sheet-head">
          <h2 id={titleId} ref={title} tabIndex={-1} className="verse-sheet-title">
            {reference}
          </h2>
          <button type="button" className="verse-sheet-close" onClick={onClose}>
            Close
          </button>
        </div>
        <div className="verse-sheet-body">{body}</div>
      </section>
    </div>,
    document.body,
  );
}
