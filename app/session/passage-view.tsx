import type { PassageState } from "./use-passage";

// The text comes from /api/passage. While it loads, or if it can't, show a quiet
// message, and never any Bible text from anywhere else.
export function PassageView({
  reference,
  state,
  onRetry,
}: {
  reference: string;
  state: PassageState;
  onRetry: () => void;
}) {
  return (
    <section className="passage" aria-label={reference}>
      <h3 className="reference">{reference}</h3>
      {state.status === "ready" ? (
        <>
          {state.passage.text.split(/\n\s*\n/).map((paragraph, index) => (
            <p key={index} className="verses">
              {paragraph}
            </p>
          ))}
          <p className="attribution">{state.passage.attribution}</p>
        </>
      ) : state.status === "failed" ? (
        <>
          <p className="placeholder" role="status">
            The passage could not be loaded. You may be offline. You can try
            again, or open your own Bible to {reference} and read it slowly.
          </p>
          <button type="button" className="nav-button retry" onClick={onRetry}>
            Try again
          </button>
        </>
      ) : (
        <p className="placeholder" role="status">
          Loading the passage…
        </p>
      )}
    </section>
  );
}
