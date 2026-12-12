// Server only. Turns upstream output into plain paragraphs for the app.

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

/** Decodes entities in one pass, so "&amp;#39;" becomes "&#39;", not "'". */
function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, name: string) => {
    if (name[0] === "#") {
      const code =
        name[1] === "x" || name[1] === "X"
          ? parseInt(name.slice(2), 16)
          : parseInt(name.slice(1), 10);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
    }
    return NAMED_ENTITIES[name.toLowerCase()] ?? match;
  });
}

/** Trims each line, collapses runs of spaces, and keeps at most one blank line. */
export function cleanText(raw: string): string {
  return raw
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t ]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Converts an HTML excerpt to plain text. Source line breaks are not
 * meaningful in HTML, so they become spaces first. <br> makes a new line, and
 * block-level tags (opening or closing) make a paragraph break.
 */
export function htmlToText(html: string): string {
  const text = html
    .replace(/<(script|style|head)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "")
    .replace(/\s*\n\s*/g, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/?(p|div|h[1-6]|li|tr|blockquote)\b[^>]*>/gi, "\n\n")
    .replace(/<[^>]+>/g, "");
  return cleanText(decodeEntities(text));
}

/** Removes the "[26]" verse markers that the ESV and NLT fetchers leave in. */
export function stripVerseNumbers(numbered: string): string {
  return cleanText(numbered.replace(/\[\d+\][ \t\u00a0]*/g, ""));
}
