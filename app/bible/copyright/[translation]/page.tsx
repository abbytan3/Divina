import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  attributionParagraphs,
  ESV_SITE,
  PERMISSIONS_URL,
  TRANSLATION_NAMES,
} from "../../../../lib/bible/attribution";
import { TRANSLATIONS, type Translation } from "../../../../lib/plans/types";
import { SHORT_NAME, withTranslation } from "../../translation";

type Props = { params: Promise<{ translation: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return TRANSLATIONS.map((translation) => ({ translation }));
}

function isTranslation(value: string): value is Translation {
  return (TRANSLATIONS as readonly string[]).includes(value);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { translation } = await params;
  return {
    title: isTranslation(translation)
      ? `${SHORT_NAME[translation]} copyright · Divina`
      : "Bible · Divina",
  };
}

export default async function CopyrightPage({ params }: Props) {
  const { translation } = await params;
  if (!isTranslation(translation)) notFound();

  const short = SHORT_NAME[translation];
  return (
    <>
      <header className="bible-top">
        <Link href={withTranslation("/bible", translation)} className="bible-back">
          Bible
        </Link>
      </header>
      <main className="bible-main">
        <h1>{short} copyright</h1>
        <p className="bible-quiet">{TRANSLATION_NAMES[translation]}</p>
        {attributionParagraphs(translation).map((paragraph) => (
          <p key={paragraph} className="bible-notice">
            {paragraph}
          </p>
        ))}
        <p>
          The text is loaded from the publisher&rsquo;s own service when you open a chapter.
        </p>
        <p>
          {translation === "esv" ? (
            <>
              Read more at{" "}
              <a href={ESV_SITE} target="_blank" rel="noopener noreferrer">
                www.esv.org
              </a>
              .{" "}
            </>
          ) : null}
          <a href={PERMISSIONS_URL[translation]} target="_blank" rel="noopener noreferrer">
            {translation === "esv" ? "The ESV API terms of use" : "Tyndale\u2019s permissions page"}
          </a>
          .
        </p>
      </main>
    </>
  );
}
