// Plain data, safe to import from server pages and the route handler.
import type { Translation } from "../plans/types";

// Wording copied from each publisher's own page, word for word:
// ESV (checked 2026-12-11): the long notice from "What is the standard
//      copyright notice I need to include on my website?" at
//      https://api.esv.org/#copyright, the variant for quotations marked
//      "ESV", because the app offers two translations and marks each ESV
//      quotation. The API's terms govern our use, so this is chosen over the
//      crossway.org wording. Its two paragraphs are kept apart by a blank line.
// NLT (checked 2026-12-11): the credit line "When multiple translations are
//      being used in a project" at
//      https://tyndalechristianresources.tyndale.com/permissions, which says
//      it "must appear on the copyright page or title page of the work".
// These full notices are shown only on /bible/copyright/<translation>; next to
// the text the app shows SHORT_NOTICE (see app/bible/short-attribution.tsx).
// Check again before launch, because publishers change this wording.
export const ATTRIBUTION: Record<Translation, string> = {
  esv:
    "Scripture quotations marked “ESV” are from the ESV® Bible (The Holy Bible, English Standard Version®), © 2001 by Crossway, a publishing ministry of Good News Publishers. Used by permission. All rights reserved. The ESV text may not be quoted in any publication made available to the public by a Creative Commons license. The ESV may not be translated into any other language.\n\nUsers may not copy or download more than 500 verses of the ESV Bible or more than one half of any book of the ESV Bible.",
  nlt:
    "Scripture quotations marked (NLT) are taken from the Holy Bible, New Living Translation, copyright © 1996, 2004, 2015 by Tyndale House Ministries. Used by permission. All rights reserved.",
};

/** The notice as paragraphs, for pages that show it. */
export function attributionParagraphs(translation: Translation): string[] {
  return ATTRIBUTION[translation].split("\n\n");
}

// The short credit shown with each quotation, and returned by /api/passage as
// `attribution`. ESV: "With each quotation, include the letters "ESV.""
// (https://api.esv.org/#copyright). The ESV API's own short notice is turned
// off in lib/bible/esv.ts so the letters are not shown twice. NLT: its
// initials, matching the "marked (NLT)" credit line above. Any notice an API
// puts inside the passage text itself is kept and shown with the text.
export const SHORT_NOTICE: Record<Translation, string> = {
  esv: "ESV",
  nlt: "NLT",
};

export const TRANSLATION_NAMES: Record<Translation, string> = {
  esv: "English Standard Version",
  nlt: "New Living Translation",
};

// ESV's API terms say each page that uses the text must link to www.esv.org.
export const ESV_SITE = "https://www.esv.org";
// The publisher's terms for using each translation.
export const PERMISSIONS_URL: Record<Translation, string> = {
  esv: "https://api.esv.org/",
  nlt: "https://tyndalechristianresources.tyndale.com/permissions",
};
