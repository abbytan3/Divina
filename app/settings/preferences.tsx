"use client";

import { useEffect, useId, useState } from "react";
import { TRANSLATIONS } from "../../lib/plans/types";
import {
  editReading,
  pendingEdits,
  setSettings,
  TEXT_SIZES,
  THEMES,
  type ReadingEdits,
} from "../../lib/settings/settings";
import { useSettings } from "../../lib/settings/use-settings";
import { SHORT_NAME } from "../bible/translation";
import { ReminderSettings } from "../reminders/reminder-settings";

/** A label with the choices beside it, one of them picked. */
function Choice<T extends string>({
  legend,
  name,
  options,
  value,
  label,
  onChange,
}: {
  legend: string;
  name: string;
  options: readonly T[];
  value: T;
  label: (option: T) => string;
  onChange: (option: T) => void;
}) {
  const labelId = useId();
  return (
    <div className="choice" role="radiogroup" aria-labelledby={labelId}>
      <span id={labelId} className="choice-label">{legend}</span>
      <div className="choice-options">
        {options.map((option) => (
          <label key={option}>
            <input
              type="radio"
              name={name}
              value={option}
              checked={option === value}
              onChange={() => onChange(option)}
            />
            <span>{label(option)}</span>
          </label>
        ))}
      </div>
    </div>
  );
}

const capitalise = (word: string) => word[0].toUpperCase() + word.slice(1);

/** How long the button says "Saved". */
const SAVED_MS = 2_500;

/**
 * Reading settings. Choices are a draft, applied only by the Save button;
 * leaving the page drops them.
 */
export function ReadingSection() {
  const saved = useSettings();
  const [edits, setEdits] = useState<ReadingEdits>({});
  const [justSaved, setJustSaved] = useState(false);
  const pending = pendingEdits(saved, edits);
  const dirty = Object.keys(pending).length > 0;
  const draft = { ...saved, ...pending };

  useEffect(() => {
    if (!justSaved) return;
    const timer = window.setTimeout(() => setJustSaved(false), SAVED_MS);
    return () => window.clearTimeout(timer);
  }, [justSaved]);

  function change(next: ReadingEdits) {
    setEdits(editReading(saved, edits, next));
    setJustSaved(false);
  }

  function save() {
    if (!dirty) return;
    setSettings(pending);
    setEdits({});
    setJustSaved(true);
  }

  return (
    <section className="settings-section" aria-labelledby="settings-reading">
      <h2 id="settings-reading" className="settings-heading">
        Reading
      </h2>
      <p className="settings-hint">Your reading settings. Changes apply when you save.</p>
      <Choice
        legend="Translation"
        name="translation"
        options={TRANSLATIONS}
        value={draft.translation}
        label={(option) => SHORT_NAME[option]}
        onChange={(translation) => change({ translation })}
      />
      <Choice
        legend="Verse numbers"
        name="verse-numbers"
        options={["off", "on"] as const}
        value={draft.verseNumbers ? "on" : "off"}
        label={capitalise}
        onChange={(option) => change({ verseNumbers: option === "on" })}
      />
      <Choice
        legend="Text size"
        name="text-size"
        options={TEXT_SIZES}
        value={draft.textSize}
        label={capitalise}
        onChange={(textSize) => change({ textSize })}
      />
      <Choice
        legend="Appearance"
        name="theme"
        options={THEMES}
        value={draft.theme}
        label={capitalise}
        onChange={(theme) => change({ theme })}
      />
      {/* aria-disabled, not disabled, so focus stays on the button after saving. */}
      <button
        type="button"
        className="settings-button settings-save"
        aria-disabled={!dirty}
        onClick={save}
      >
        {justSaved && !dirty ? "Saved" : "Save reading settings"}
      </button>
      <p className="settings-announce" role="status">
        {justSaved && !dirty ? "Saved" : ""}
      </p>
    </section>
  );
}

/** The daily reminder card; its switch saves at once, as it asks for permission. */
export function DailyReminderSection() {
  const { reminder } = useSettings();

  return (
    <div className="settings-reminder">
      <h2 className="settings-announce">Daily reminder</h2>
      <ReminderSettings value={reminder} onChange={(next) => setSettings({ reminder: next })} />
    </div>
  );
}
