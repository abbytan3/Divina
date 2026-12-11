import Link from "next/link";
import { attributionParagraphs, ESV_SITE } from "../../lib/bible/attribution";
import type { Translation } from "../../lib/plans/types";
import { SHORT_NAME } from "./translation";

// Shown at the bottom of every chapter page, whether or not the text loaded.
export function ChapterFooter({ translation }: { translation: Translation }) {
  return (
    <footer className="bible-footer">
      {attributionParagraphs(translation).map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
      {translation === "esv" ? (
        <p>
          ESV text provided by{" "}
          <a href={ESV_SITE} target="_blank" rel="noopener noreferrer">
            www.esv.org
          </a>
          .
        </p>
      ) : null}
      <p>
        <Link href={`/bible/copyright/${translation}`}>
          {SHORT_NAME[translation]} copyright and permissions
        </Link>
      </p>
    </footer>
  );
}
