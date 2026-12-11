"use client";

import { useId, useRef } from "react";
import { MAX_NAME_LENGTH } from "../../lib/account/name";
import { useNameEntry } from "../account/name-screen";

/**
 * The name field under the logo on first launch. Same checks and tidying as
 * the name screen (useNameEntry); Return or Go on the keyboard submits.
 */
export function OpeningName({
  initialName,
  needed,
  onSubmit,
}: {
  initialName: string;
  /** True once it is known this device has no name (shown even in short mode). */
  needed: boolean;
  onSubmit: (name: string) => Promise<void>;
}) {
  const input = useRef<HTMLInputElement>(null);
  const { value, setValue, error, busy, submit } = useNameEntry(initialName, async (name) => {
    // Close the keyboard so the logo has its place back before it moves.
    input.current?.blur();
    await onSubmit(name);
  });
  const id = useId();

  return (
    <form
      className={needed ? "opening-name opening-name-needed" : "opening-name"}
      onSubmit={submit}
      noValidate
    >
      <label className="visually-hidden" htmlFor={`${id}-name`}>
        Your full name
      </label>
      <input
        ref={input}
        id={`${id}-name`}
        type="text"
        name="name"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="Your full name"
        autoComplete="name"
        autoCapitalize="words"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="go"
        maxLength={MAX_NAME_LENGTH + 20}
        readOnly={busy}
        aria-invalid={error !== null}
        aria-describedby={error !== null ? `${id}-error ${id}-privacy` : `${id}-privacy`}
      />
      {error !== null && (
        <p id={`${id}-error`} className="opening-name-error" role="alert">
          {error}
        </p>
      )}
      <p className="opening-name-status" aria-live="polite">
        {busy ? "One moment…" : ""}
      </p>
      <p id={`${id}-privacy`} className="opening-privacy">
        Only your name and reading progress are stored.
      </p>
    </form>
  );
}
