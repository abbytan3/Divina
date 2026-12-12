"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import "./user-menu.css";

/** The round user icon at the right of the top bar: opens Profile and Settings. */
export function UserMenu() {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const path = usePathname();
  const onUserPage = path === "/profile" || path === "/settings";

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div
      className="user-menu"
      ref={root}
      // Tabbing past the last link closes the menu.
      onBlur={(event) => {
        const next = event.relatedTarget;
        if (next && !event.currentTarget.contains(next)) setOpen(false);
      }}
    >
      <button
        ref={button}
        type="button"
        className="user-button"
        aria-label="Profile and settings"
        aria-expanded={open}
        aria-controls={menuId}
        aria-current={onUserPage ? "page" : undefined}
        onClick={() => setOpen((value) => !value)}
      >
        <svg viewBox="0 0 24 24" className="user-icon" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
          <circle cx="12" cy="12" r="9.25" />
          <circle cx="12" cy="9.75" r="3" />
          <path d="M6.5 18c1.2-2.4 3.2-3.5 5.5-3.5s4.3 1.1 5.5 3.5" />
        </svg>
      </button>
      <div className="user-popover" id={menuId} hidden={!open}>
        <Link href="/profile" className="user-item" onClick={() => setOpen(false)}>Profile</Link>
        <Link href="/settings" className="user-item" onClick={() => setOpen(false)}>Settings</Link>
      </div>
    </div>
  );
}
