"use client";

import { TRANSLATIONS } from "../../lib/plans/types";
import { setSettings, TEXT_SIZES, THEMES } from "../../lib/settings/settings";
import { useSettings } from "../../lib/settings/use-settings";
import { SHORT_NAME } from "../bible/translation";
import { ReminderSettings } from "../reminders/reminder-settings";

/** A row of choices where one is picked. */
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
  return (
    <fieldset className="choice">
      <legend className="settings-label">{legend}</legend>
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
    </fieldset>
  );
}

const capitalise = (word: string) => word[0].toUpperCase() + word.slice(1);

/** Settings for reading, appearance and the daily reminder, saved on this device. */
export function Preferences() {
  const settings = useSettings();

  return (
    <>
      <section className="settings-section" aria-labelledby="settings-reading">
        <h2 id="settings-reading" className="settings-heading">
          Reading
        </h2>
        <Choice
          legend="Default translation"
          name="translation"
          options={TRANSLATIONS}
          value={settings.translation}
          label={(option) => SHORT_NAME[option]}
          onChange={(translation) => setSettings({ translation })}
        />
        <Choice
          legend="Verse numbers"
          name="verse-numbers"
          options={["off", "on"] as const}
          value={settings.verseNumbers ? "on" : "off"}
          label={capitalise}
          onChange={(option) => setSettings({ verseNumbers: option === "on" })}
        />
        <Choice
          legend="Text size"
          name="text-size"
          options={TEXT_SIZES}
          value={settings.textSize}
          label={capitalise}
          onChange={(textSize) => setSettings({ textSize })}
        />
        <Choice
          legend="Appearance"
          name="theme"
          options={THEMES}
          value={settings.theme}
          label={capitalise}
          onChange={(theme) => setSettings({ theme })}
        />
      </section>

      <ReminderSettings
        value={settings.reminder}
        onChange={(reminder) => setSettings({ reminder })}
      />
    </>
  );
}
