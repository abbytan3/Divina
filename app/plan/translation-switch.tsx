"use client";

import { TRANSLATIONS, type Translation } from "../../lib/plans/types";
import { setSettings } from "../../lib/settings/settings";
import { SHORT_NAME } from "../bible/translation";
import "./translation-switch.css";

/**
 * A compact ESV | NLT control. Choosing one is saved on the device as the
 * default translation, so every session and every later visit opens with it.
 */
export function TranslationSwitch({ translation }: { translation: Translation }) {
  return (
    <div className="translation-switch" role="group" aria-label="Translation">
      {TRANSLATIONS.map((option) => (
        <button
          key={option}
          type="button"
          className="translation-option"
          aria-pressed={option === translation}
          onClick={() => setSettings({ translation: option })}
        >
          {SHORT_NAME[option]}
        </button>
      ))}
    </div>
  );
}
