import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Translation } from "../../../../lib/plans/types";
import { ChapterFooter } from "../../chapter-footer";
import { ChapterText } from "../../chapter-text";
import {
  chapterReference,
  findBook,
  nextChapter,
  parseChapter,
  previousChapter,
  type ChapterLink,
} from "../../books";
import { Picker } from "../../picker";
import { readTranslation, withTranslation } from "../../translation";
import { TranslationToggle } from "../../translation-toggle";

type Props = {
  params: Promise<{ book: string; chapter: string }>;
  searchParams: Promise<{ t?: string | string[] }>;
};

export async function generateMetadata({ params }: Pick<Props, "params">): Promise<Metadata> {
  const { book: slug, chapter: chapterText } = await params;
  const book = findBook(slug);
  const chapter = book ? parseChapter(book, chapterText) : null;
  return { title: book && chapter ? `${book.name} ${chapter} · Divina` : "Bible · Divina" };
}

function ChapterButton({
  link,
  label,
  translation,
}: {
  link: ChapterLink | null;
  label: string;
  translation: Translation;
}) {
  if (!link) {
    return (
      <span className="bible-button" aria-disabled="true">
        {label}
      </span>
    );
  }
  const name = `${link.book.name} ${link.chapter}`;
  return (
    <Link
      className="bible-button primary"
      href={withTranslation(`/bible/${link.book.slug}/${link.chapter}`, translation)}
      aria-label={`${label}: ${name}`}
    >
      {label}
      <small>{name}</small>
    </Link>
  );
}

export default async function ChapterPage({ params, searchParams }: Props) {
  const { book: slug, chapter: chapterText } = await params;
  const book = findBook(slug);
  const chapter = book ? parseChapter(book, chapterText) : null;
  if (!book || !chapter) notFound();

  const translation = readTranslation((await searchParams).t);
  const path = `/bible/${book.slug}/${chapter}`;

  return (
    <>
      <header className="bible-top">
        <Link href="/bible" className="bible-back">
          Bible
        </Link>
        <TranslationToggle
          current={translation}
          hrefs={{ esv: withTranslation(path, "esv"), nlt: withTranslation(path, "nlt") }}
        />
      </header>
      <main className="bible-main">
        <Picker
          key={`${book.slug}-${chapter}`}
          bookSlug={book.slug}
          chapter={chapter}
          translation={translation}
        />
        <h1>
          {book.name} {chapter}
        </h1>
        <ChapterText
          key={`${translation}-${book.slug}-${chapter}`}
          reference={chapterReference(book, chapter)}
          translation={translation}
        />
      </main>
      <ChapterFooter translation={translation} />
      <nav className="bible-nav" aria-label="Chapters">
        <ChapterButton link={previousChapter(book, chapter)} label="Previous" translation={translation} />
        <ChapterButton link={nextChapter(book, chapter)} label="Next" translation={translation} />
      </nav>
    </>
  );
}
