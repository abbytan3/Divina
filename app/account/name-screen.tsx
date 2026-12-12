"use client";

import { useState, type FormEvent } from "react";
import { PRIVACY_LINE } from "./privacy";
import { displayName, MAX_NAME_LENGTH, nameProblem } from "../../lib/account/name";

/**
 * The name entry shared by the name screen and the opening (app/opening):
 * the same checks (nameProblem), the same tidying (displayName) and the same
 * "busy until it settles", so both ask for a name the same way.
 */
export function useNameEntry(
  initialName: string,
  /** Called with the tidied name; busy stays true until it settles. */
  onSubmit: (name: string) => Promise<void>,
) {
  const [value, setValue] = useState(initialName);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const problem = nameProblem(value);
    setError(problem);
    if (problem !== null) return;
    setBusy(true);
    try {
      await onSubmit(displayName(value));
    } finally {
      setBusy(false);
    }
  };

  return { value, setValue, error, busy, submit };
}

/** The reader's full name, which is also their account, as a full screen. */
export function NameScreen({
  initialName,
  onSubmit,
}: {
  initialName: string;
  /** Called with the tidied name; the screen shows "One moment" until it settles. */
  onSubmit: (name: string) => Promise<void>;
}) {
  const { value, setValue, error, busy, submit } = useNameEntry(initialName, onSubmit);

  return (
    <main className="screen">
      <form className="welcome name-form" onSubmit={submit} noValidate>
        <h1>Divina</h1>
        <p>A quiet space to pray with scripture.</p>
        <label className="name-field">
          <span>Enter your name</span>
          <input
            type="text"
            name="name"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder="e.g. Ben Smith"
            autoComplete="name"
            autoCapitalize="words"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
            maxLength={MAX_NAME_LENGTH + 20}
            aria-invalid={error !== null}
            aria-describedby={error !== null ? "name-error name-hint" : "name-hint"}
          />
        </label>
        {error !== null && (
          <p id="name-error" className="name-error" role="alert">
            {error}
          </p>
        )}
        <p id="name-hint" className="name-hint">
          Use your full name, so you can continue on another device with the same name.
        </p>
        <button type="submit" className="begin" disabled={busy}>
          {busy ? "One moment…" : "Continue"}
        </button>
        <p className="privacy">{PRIVACY_LINE}</p>
      </form>
    </main>
  );
}
