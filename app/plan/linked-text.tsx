"use client";

import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { splitReferences } from "../../lib/plans/linked-text";
import type { Translation } from "../../lib/plans/types";
import { LinkedVerseSheet } from "./linked-verse-sheet";
import "./linked-verse.css";

/** Where the reader was when a verse opened, so closing returns them there. */
type Return = {
  reference: string;
  trigger: HTMLElement;
  scrolls: [HTMLElement | Window, number][];
};

// Every scrolled ancestor of the tapped reference, and the window, with its position.
function scrollsAbove(from: HTMLElement): [HTMLElement | Window, number][] {
  const list: [HTMLElement | Window, number][] = [];
  for (let node: HTMLElement | null = from; node; node = node.parentElement) {
    if (node.scrollTop > 0) list.push([node, node.scrollTop]);
  }
  list.push([window, window.scrollY]);
  return list;
}

/**
 * Plan text with Bible references in it. Each reference is a dotted-underlined
 * button that opens that verse in a sheet, in the given translation. Closing
 * the sheet puts the scroll positions back and focuses the tapped reference.
 * Text with no references renders as plain paragraphs.
 */
export function LinkedText({
  text,
  linkedVerses,
  translation,
  className,
}: {
  text: string;
  /** The session's linkedVerses list. */
  linkedVerses: readonly string[];
  translation: Translation;
  className?: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<string | null>(null);
  const returning = useRef<Return | null>(null);

  const openVerse = (reference: string, trigger: HTMLElement) => {
    returning.current = { reference, trigger, scrolls: scrollsAbove(trigger) };
    setOpen(reference);
  };

  const close = useCallback(() => setOpen(null), []);

  // Runs once the sheet has gone from the page, so focus lands on the reference.
  useEffect(() => {
    if (open !== null || returning.current === null) return;
    const { reference, trigger, scrolls } = returning.current;
    returning.current = null;
    for (const [element, top] of scrolls) {
      if (element === window) window.scrollTo(0, top);
      else (element as HTMLElement).scrollTop = top;
    }
    // The tapped button may have been re-rendered (e.g. after a translation
    // change); fall back to the first button for the same reference.
    const target = trigger.isConnected
      ? trigger
      : root.current?.querySelector<HTMLElement>(`[data-verse="${CSS.escape(reference)}"]`);
    target?.focus({ preventScroll: true });
  }, [open]);

  const paragraphs = text.split(/\n\s*\n/);

  return (
    <div ref={root} className="linked-text">
      {paragraphs.map((paragraph, index) => (
        <p key={index} className={className}>
          {splitReferences(paragraph, linkedVerses).map((piece, position) =>
            piece.kind === "text" ? (
              <Fragment key={position}>{piece.text}</Fragment>
            ) : (
              <button
                key={position}
                type="button"
                className="verse-link"
                data-verse={piece.reference}
                onClick={(event) => openVerse(piece.reference, event.currentTarget)}
              >
                {piece.text}
              </button>
            ),
          )}
        </p>
      ))}
      {open !== null && (
        <LinkedVerseSheet reference={open} translation={translation} onClose={close} />
      )}
    </div>
  );
}
