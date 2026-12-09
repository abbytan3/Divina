import { NextResponse, type NextRequest } from "next/server";
import { PassageError } from "../../../lib/bible/errors";
import { getPassage, parsePassageQuery } from "../../../lib/bible/passage";

// GET /api/passage?reference=Luke+1:26-38&translation=esv|nlt
// 200: { reference, translation, text, attribution }
// 400: bad input. 503: key not set on the server. 502: upstream failed.
// Errors are { error: { code, message } } and never include upstream text.

const NO_STORE = { "Cache-Control": "no-store" };

function failure(status: number, code: string, message: string) {
  return NextResponse.json({ error: { code, message } }, { status, headers: NO_STORE });
}

export async function GET(request: NextRequest) {
  const parsed = parsePassageQuery(request.nextUrl.searchParams);
  if (!parsed.ok) {
    return failure(400, parsed.error.code, parsed.error.message);
  }

  try {
    const passage = await getPassage(parsed.query);
    return NextResponse.json(passage, { headers: NO_STORE });
  } catch (error) {
    if (error instanceof PassageError && error.code === "not_configured") {
      return failure(503, "not_configured", "This translation is not set up on the server.");
    }
    return failure(
      502,
      "upstream_failed",
      "This passage could not be loaded right now. Try again later or use the other translation.",
    );
  }
}
