// Server only. NLT API passage endpoint, documented at https://api.nlt.to/Documentation
// It returns an HTML excerpt with a reference heading, section headings, verse
// numbers and footnotes. The key goes in the `key` query parameter, as the
// documentation requires.
import { PassageError } from "./errors";
import { htmlToText } from "./text";

const ENDPOINT = "https://api.nlt.to/api/passages";
const TIMEOUT_MS = 10_000;

// Markup that is not Bible text. Keep the tn-ref removal before the tn one:
// a footnote's <span class="tn"> contains a nested tn-ref span.
const NON_TEXT: RegExp[] = [
  /<h[23]\b[^>]*>[\s\S]*?<\/h[23]\s*>/gi, // reference heading, section headings
  /<a class="a-tn"\s*>[\s\S]*?<\/a>/gi, // footnote markers
  /<span class="tn-ref"\s*>[\s\S]*?<\/span>/gi, // footnote labels
  /<span class="tn"\s*>[\s\S]*?<\/span>/gi, // footnote bodies
];

const VERSE_NUMBER = /<span class="vn"\s*>\s*(\d+)\s*<\/span>/gi;

/** Plain text from the NLT HTML excerpt, with "[26]" verse markers and no headings or footnotes. */
export function nltHtmlToText(html: string): string {
  let body = html.replace(VERSE_NUMBER, "[$1] ");
  for (const pattern of NON_TEXT) body = body.replace(pattern, "");
  // Removing a footnote marker can leave a space before punctuation.
  return htmlToText(body).replace(/ +([,.;:!?”’])/g, "$1");
}

/** `reference` must already be a normalised reference, such as "Luke 1:26-38". */
export async function fetchNltPassage(reference: string, apiKey: string): Promise<string> {
  const url = new URL(ENDPOINT);
  url.searchParams.set("ref", reference);
  url.searchParams.set("version", "NLT");
  url.searchParams.set("key", apiKey);

  let response: Response;
  try {
    response = await fetch(url, {
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new PassageError("upstream_failed");
  }
  if (!response.ok) throw new PassageError("upstream_failed");

  let html: string;
  try {
    html = await response.text();
  } catch {
    throw new PassageError("upstream_failed");
  }

  const text = nltHtmlToText(html);
  if (!text) throw new PassageError("upstream_failed");
  return text;
}
