"use client";

import { useSyncExternalStore } from "react";
import {
  DEFAULT_TEXT_SIZE,
  isTextSize,
  TEXT_SIZE_KEY,
  TEXT_SIZES,
  type TextSize,
} from "./text-size";

// <html data-text-size> is the live value; localStorage keeps it between visits.
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function readTextSize(): TextSize {
  const value = document.documentElement.dataset.textSize;
  return isTextSize(value) ? value : DEFAULT_TEXT_SIZE;
}

function saveTextSize(size: TextSize) {
  document.documentElement.dataset.textSize = size;
  try {
    localStorage.setItem(TEXT_SIZE_KEY, size);
  } catch {
    // Storage can be blocked; the choice still applies until the app closes.
  }
  listeners.forEach((listener) => listener());
}

export function TextSizeSetting() {
  const current = useSyncExternalStore(
    subscribe,
    readTextSize,
    () => DEFAULT_TEXT_SIZE,
  );

  return (
    <fieldset className="text-size">
      <legend>Text size</legend>
      {TEXT_SIZES.map((size) => (
        <label key={size}>
          <input
            type="radio"
            name="text-size"
            value={size}
            checked={current === size}
            onChange={() => saveTextSize(size)}
          />
          <span>{size}</span>
        </label>
      ))}
    </fieldset>
  );
}
