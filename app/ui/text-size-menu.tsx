"use client";

import { useEffect, useId, useRef, useState } from "react";
import { TextSizeSetting } from "../text-size-setting";
import "./text-size-menu.css";

/**
 * "Aa" in the top bar opens a small menu with the text size choice (the same
 * setting, saved the same way, as before; see app/text-size.ts). Tapping
 * outside or pressing Escape closes it.
 */
export function TextSizeMenu() {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    }

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div className="aa" ref={root}>
      <button
        ref={button}
        type="button"
        className="aa-button"
        aria-label="Text size"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
      >
        <span aria-hidden="true">Aa</span>
      </button>
      <div id={menuId} className="aa-menu" hidden={!open}>
        <TextSizeSetting />
      </div>
    </div>
  );
}
