"use client";

import type { ReactNode } from "react";
import { Opening } from "./opening";
import { markOpeningSeen, useOpeningSeen } from "./opening-seen";

/**
 * Shows Home with the opening over it until the opening has been watched on
 * this device; after that, launches go straight to Home. The prerendered page
 * always includes the opening, and CSS hides it before first paint when
 * <html data-opening-seen> is set, so returning readers never see it flash.
 */
export function OpeningGate({ children }: { children: ReactNode }) {
  const seen = useOpeningSeen();

  return (
    <>
      {children}
      {!seen && <Opening onDone={markOpeningSeen} />}
    </>
  );
}
