"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Opening } from "../opening/opening";
import { onProgressSaved } from "../progress/use-progress";
import { NameScreen } from "./name-screen";
import { currentReader, setReader, useReader } from "./reader-store";
import { syncAccount } from "./sync-client";
import { WelcomeBack } from "./welcome-back";

// Waits this long for the server after the name is entered, then carries on
// from the device; a slow network never keeps the reader out.
const NAME_CHECK_TIMEOUT_MS = 5_000;

// Set once the Home opening has played in this page load, so going back to
// Home (from a plan page, say) doesn't play the opening again. Module state
// survives client-side navigation; a fresh launch starts again at false.
let openingWatched = false;

/**
 * Asks for the reader's name on first visit, then shows the app and keeps
 * progress in sync with the account for that name: when the app opens, comes
 * back to the screen, comes back online, and each time a day is completed.
 * Everything works from the device when offline or without the database.
 */
export function AccountGate({
  children,
  entry = "screen",
}: {
  children: ReactNode;
  /**
   * How a reader without a name enters one: "screen" (the name screen) or
   * "opening" (Home: a field under the logo in the opening, which then
   * carries the logo to the top bar; see app/opening/opening.tsx).
   */
  entry?: "screen" | "opening";
}) {
  const reader = useReader();
  // Home's opening: "intro" while it plays at launch, "again" when the name
  // was forgotten later and is being asked for again, null once done.
  const [opening, setOpening] = useState<"intro" | "again" | null>(
    entry === "opening" && !openingWatched ? "intro" : null,
  );
  const [prompt, setPrompt] = useState<"ask" | "joining" | null>(null);
  const [lastName, setLastName] = useState("");
  // Read inside the sync loop, which outlives a render.
  const promptOpen = useRef(false);
  useEffect(() => {
    promptOpen.current = prompt !== null;
  }, [prompt]);
  // Set when the name screen or the prompt has just synced, so the effect
  // below doesn't send the same request again straight away.
  const justSynced = useRef(false);

  const name = reader?.name ?? null;
  const linked = reader?.linked ?? false;

  useEffect(() => {
    if (name === null) return;
    let cancelled = false;
    let running = false;
    let again = false;

    const run = async () => {
      if (running) {
        again = true;
        return;
      }
      running = true;
      do {
        again = false;
        const now = currentReader();
        if (cancelled || promptOpen.current || now === null) break;
        const result = await syncAccount(now.name, now.linked);
        if (cancelled) break;
        if (result === "synced" && !now.linked) {
          justSynced.current = true;
          setReader({ ...now, linked: true });
        }
        if (result === "exists") {
          setPrompt("ask");
          break;
        }
      } while (again);
      running = false;
    };

    const onVisible = () => {
      if (document.visibilityState === "visible") void run();
    };
    window.addEventListener("online", run);
    document.addEventListener("visibilitychange", onVisible);
    const stopSaved = onProgressSaved(() => void run());
    if (justSynced.current) justSynced.current = false;
    else void run();

    return () => {
      cancelled = true;
      window.removeEventListener("online", run);
      document.removeEventListener("visibilitychange", onVisible);
      stopSaved();
    };
  }, [name, linked]);

  // The name was entered: check it before anything syncs. If the account
  // already has progress, ask "Welcome back" first. Offline or without the
  // database it is accepted on this device and synced later.
  const submitName = async (entered: string) => {
    const result = await syncAccount(entered, false, NAME_CHECK_TIMEOUT_MS);
    justSynced.current = result === "synced";
    setReader({ name: entered, linked: result === "synced" });
    if (result === "exists") setPrompt("ask");
  };

  const yes = async () => {
    if (!reader) return;
    setPrompt("joining");
    const result = await syncAccount(reader.name, true);
    // Linked even if that sync failed: the reader said yes, so the next one
    // merges without asking again.
    justSynced.current = result === "synced";
    setReader({ ...reader, linked: true });
    setPrompt(null);
  };

  const no = () => {
    if (!reader) return;
    // Forget the name on this device only; no progress is removed anywhere.
    setLastName(reader.name);
    setPrompt(null);
    setReader(null);
  };

  const welcomeBack =
    reader && prompt !== null ? (
      <WelcomeBack
        name={reader.name}
        joining={prompt === "joining"}
        onYes={yes}
        onNo={no}
      />
    ) : null;

  if (entry === "opening") {
    // Home: the name is asked for inside the opening, never on a screen of its own.
    const showOpening = opening !== null || reader === null;
    return (
      <>
        {reader && <div inert={prompt !== null || showOpening}>{children}</div>}
        {showOpening && (
          <Opening
            askName={reader === undefined ? undefined : reader === null}
            canLeave={reader != null && prompt === null}
            // A saved name gets the short opening: the logo only, no typing.
            short={reader != null}
            instant={opening === null}
            initialName={lastName}
            onSubmitName={async (entered) => {
              // Asked again after the opening had finished: keep it up until done.
              if (opening === null) setOpening("again");
              await submitName(entered);
            }}
            onDone={() => {
              openingWatched = true;
              setOpening(null);
            }}
          />
        )}
        {welcomeBack && <div className="account-prompt">{welcomeBack}</div>}
      </>
    );
  }

  // Not read yet (the page is prerendered): hold an empty screen for a moment.
  if (reader === undefined) return <main className="screen" />;

  if (reader === null) {
    return <NameScreen initialName={lastName} onSubmit={submitName} />;
  }

  return (
    <>
      <div inert={prompt !== null}>{children}</div>
      {welcomeBack}
    </>
  );
}
