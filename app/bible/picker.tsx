"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { Translation } from "../../lib/plans/types";
import { BOOKS, findBook } from "./books";
import { withTranslation } from "./translation";

const OLD = BOOKS.filter((book) => book.testament === "old");
const NEW = BOOKS.filter((book) => book.testament === "new");

export function Picker({
  bookSlug,
  chapter: initialChapter,
  translation,
}: {
  bookSlug: string;
  chapter: number;
  translation: Translation;
}) {
  const router = useRouter();
  const [slug, setSlug] = useState(bookSlug);
  const [chapter, setChapter] = useState(initialChapter);
  const book = findBook(slug) ?? BOOKS[0];

  function submit(event: FormEvent) {
    event.preventDefault();
    router.push(withTranslation(`/bible/${book.slug}/${chapter}`, translation));
  }

  return (
    <form className="bible-picker" onSubmit={submit}>
      <label>
        <span>Book</span>
        <select
          value={book.slug}
          onChange={(event) => {
            setSlug(event.target.value);
            setChapter(1);
          }}
        >
          <optgroup label="Old Testament">
            {OLD.map((item) => (
              <option key={item.slug} value={item.slug}>
                {item.name}
              </option>
            ))}
          </optgroup>
          <optgroup label="New Testament">
            {NEW.map((item) => (
              <option key={item.slug} value={item.slug}>
                {item.name}
              </option>
            ))}
          </optgroup>
        </select>
      </label>
      <label>
        <span>Chapter</span>
        <select value={chapter} onChange={(event) => setChapter(Number(event.target.value))}>
          {Array.from({ length: book.chapters }, (_, index) => index + 1).map((number) => (
            <option key={number} value={number}>
              {number}
            </option>
          ))}
        </select>
      </label>
      <button type="submit" className="bible-button primary">
        Read
      </button>
    </form>
  );
}
