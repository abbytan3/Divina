import "./verse-text.css";

/** A paragraph of Bible text; any "[26]" verse marker shows as a small number. */
export function VerseText({ text }: { text: string }) {
  // Splitting on a captured group puts the verse numbers at the odd positions.
  return text.split(/\[(\d+)\][ \t\u00a0]*/).map((part, index) =>
    index % 2 === 1 ? (
      <sup key={index} className="verse-number">
        {part}
      </sup>
    ) : (
      part
    ),
  );
}
