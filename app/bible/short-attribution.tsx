import Link from "next/link";
import { ESV_SITE, SHORT_NOTICE } from "../../lib/bible/attribution";
import type { Translation } from "../../lib/plans/types";
import "./short-attribution.css";

// The one short line under a passage or chapter. The full notices live on
// /bible/copyright/esv and /bible/copyright/nlt, as both publishers allow:
// ESV: "ESV" with each quotation and a link to www.esv.org on each page
//      (https://api.esv.org/#copyright).
// NLT: the credit line on a copyright page
//      (https://tyndalechristianresources.tyndale.com/permissions).
export function ShortAttribution({
  translation,
  className,
}: {
  translation: Translation;
  className?: string;
}) {
  return (
    <p className={className ? `credit ${className}` : "credit"}>
      {SHORT_NOTICE[translation]}
      {translation === "esv" ? (
        <>
          {" · "}
          <a href={ESV_SITE} target="_blank" rel="noopener noreferrer">
            www.esv.org
          </a>
        </>
      ) : null}
      {" · "}
      <Link href={`/bible/copyright/${translation}`}>Copyright</Link>
    </p>
  );
}
