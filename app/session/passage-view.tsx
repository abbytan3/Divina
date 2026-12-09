import type { PassageText } from "./passage";

// The passage text is only ever a development sample for now. When there is no
// text (every production build), show a quiet placeholder and never any Bible text.
export function PassageView({
  reference,
  passage,
}: {
  reference: string;
  passage: PassageText | null;
}) {
  return (
    <section className="passage" aria-label={reference}>
      <h3 className="reference">{reference}</h3>
      {passage ? (
        <p className="verses">
          {passage.verses.map(({ chapter, verse, text }) => (
            <span key={`${chapter}:${verse}`}>
              <sup className="verse-number">{verse}</sup>
              {text}{" "}
            </span>
          ))}
        </p>
      ) : (
        <p className="placeholder">
          The passage will appear here. Until it does, open your own Bible to{" "}
          {reference} and read it slowly.
        </p>
      )}
    </section>
  );
}
