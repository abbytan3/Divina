"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { getSettings, subscribeSettings } from "../../lib/settings/settings";
import { THEME_COLOR, THEME_COLOR_DARK } from "../theme";

function apply() {
  const { textSize, theme } = getSettings();
  const root = document.documentElement;
  root.dataset.textSize = textSize;
  root.dataset.theme = theme;
  // The status bar follows the reader's choice, not the phone's.
  const color = theme === "dark" ? THEME_COLOR_DARK : THEME_COLOR;
  document
    .querySelectorAll('meta[name="theme-color"]')
    .forEach((meta) => meta.setAttribute("content", color));
}

/** Puts the text size and light or dark mode on <html>, on every page. */
export function ApplyAppearance() {
  // Next may rewrite the meta tags on navigation, so apply again then.
  const pathname = usePathname();
  useEffect(() => {
    apply();
    return subscribeSettings(apply);
  }, [pathname]);
  return null;
}
