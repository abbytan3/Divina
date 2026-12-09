import Link from "next/link";
import { TRANSLATIONS, type Translation } from "../../lib/plans/types";
import { SHORT_NAME } from "./translation";

// Two links rather than a stored setting: the choice lives in the address
// (?t=nlt), applies to the reader only, and survives Previous and Next.
export function TranslationToggle({
  current,
  hrefs,
}: {
  current: Translation;
  hrefs: Record<Translation, string>;
}) {
  return (
    <nav className="bible-toggle" aria-label="Translation">
      {TRANSLATIONS.map((translation) => (
        <Link
          key={translation}
          href={hrefs[translation]}
          replace
          prefetch={false}
          aria-current={translation === current ? "true" : undefined}
        >
          {SHORT_NAME[translation]}
        </Link>
      ))}
    </nav>
  );
}
