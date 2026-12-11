"use client";

import { useId, useState } from "react";
import { PassageView } from "../session/passage-view";
import type { PassageState } from "../session/use-passage";
import { ChevronIcon } from "./icons";

/**
 * The day's passage, folded away behind its reference until the reader opens
 * it, then shown in place with the short attribution line under the text.
 */
export function PassageCard({
  reference,
  state,
  onRetry,
}: {
  reference: string;
  state: PassageState;
  onRetry: () => void;
}) {
  const [open, setOpen] = useState(false);
  const panel = useId();

  return (
    <div className={open ? "passage-card card open" : "passage-card card"}>
      <button
        type="button"
        className="passage-toggle"
        aria-expanded={open}
        aria-controls={panel}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="passage-toggle-text">
          <span className="passage-ref">{reference}</span>
          <span className="passage-action">
            {open ? "Fold the passage away" : "Read the passage"}
          </span>
        </span>
        <span className="passage-chevron">
          <ChevronIcon />
        </span>
      </button>
      <div id={panel} className="passage-panel" hidden={!open}>
        <PassageView reference={reference} state={state} onRetry={onRetry} hideReference />
      </div>
    </div>
  );
}
