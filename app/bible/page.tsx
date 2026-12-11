import type { Metadata } from "next";
import Link from "next/link";
import { Picker } from "./picker";
import { readTranslation, withTranslation } from "./translation";
import { TranslationToggle } from "./translation-toggle";

export const metadata: Metadata = { title: "Bible · Divina" };

type Props = { searchParams: Promise<{ t?: string | string[] }> };

export default async function BiblePage({ searchParams }: Props) {
  const translation = readTranslation((await searchParams).t);

  return (
    <>
      <header className="bible-top">
        <Link href="/" className="bible-back">
          Divina
        </Link>
        <TranslationToggle
          current={translation}
          hrefs={{ esv: withTranslation("/bible", "esv"), nlt: withTranslation("/bible", "nlt") }}
        />
      </header>
      <main className="bible-main">
        <h1>Bible</h1>
        <p className="bible-quiet">Choose a book and a chapter. One chapter loads at a time.</p>
        <Picker key={translation} bookSlug="genesis" chapter={1} translation={translation} />
      </main>
      <footer className="bible-footer">
        <p>
          Copyright and permissions:{" "}
          <Link href="/bible/copyright/esv">ESV</Link> · <Link href="/bible/copyright/nlt">NLT</Link>
        </p>
      </footer>
    </>
  );
}
