// Server only. ESV API v3, passage text endpoint:
// https://api.esv.org/docs/passage-text
// The key goes in the Authorization header, never in the URL.
import { PassageError } from "./errors";
import { cleanText } from "./text";

const ENDPOINT = "https://api.esv.org/v3/passage/text/";
const TIMEOUT_MS = 10_000;

// Plain text only. The app shows the attribution itself, so the API's own
// reference line, headings, footnotes and copyright tags are off. Verse numbers
// come as "[26]" markers, which passage.ts keeps apart from the plain text.
const OPTIONS: Record<string, string> = {
  "include-passage-references": "false",
  "include-verse-numbers": "true",
  "include-first-verse-numbers": "true",
  "include-footnotes": "false",
  "include-footnote-body": "false",
  "include-headings": "false",
  "include-short-copyright": "false",
  "include-copyright": "false",
  "include-passage-horizontal-lines": "false",
  "include-heading-horizontal-lines": "false",
  "indent-poetry": "false",
};

/** `reference` must already be a normalised reference, such as "Luke 1:26-38". */
export async function fetchEsvPassage(reference: string, apiKey: string): Promise<string> {
  const url = new URL(ENDPOINT);
  url.searchParams.set("q", reference);
  for (const [name, value] of Object.entries(OPTIONS)) {
    url.searchParams.set(name, value);
  }

  let response: Response;
  try {
    response = await fetch(url, {
      headers: { Authorization: `Token ${apiKey}` },
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new PassageError("upstream_failed");
  }
  if (!response.ok) throw new PassageError("upstream_failed");

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new PassageError("upstream_failed");
  }

  const passages =
    typeof body === "object" && body !== null && "passages" in body
      ? (body as { passages: unknown }).passages
      : undefined;
  const first = Array.isArray(passages) ? passages[0] : undefined;
  const text = typeof first === "string" ? cleanText(first) : "";
  if (!text) throw new PassageError("upstream_failed");
  return text;
}
