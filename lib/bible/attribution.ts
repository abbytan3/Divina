// Plain data, safe to import from server pages and the route handler.
import type { Translation } from "../plans/types";

// Wording copied from each publisher's own page, checked 2026-12-09:
// ESV: the "digital works" notice at https://www.crossway.org/permissions/
// NLT: the "used exclusively" credit line at
//      https://tyndalechristianresources.tyndale.com/permissions
// Check again before launch, because publishers change this wording.
export const ATTRIBUTION: Record<Translation, string> = {
  esv:
    "Scripture quotations are from the ESV® Bible (The Holy Bible, English Standard Version®), © 2001 by Crossway, a publishing ministry of Good News Publishers. ESV Text Edition: 2025. The ESV text may not be quoted in any publication made available to the public by a Creative Commons license. The ESV may not be translated in whole or in part into any other language. Used by permission. All rights reserved.",
  nlt:
    "Scripture quotations are taken from the Holy Bible, New Living Translation, copyright © 1996, 2004, 2015 by Tyndale House Ministries. Used by permission. All rights reserved.",
};

export const TRANSLATION_NAMES: Record<Translation, string> = {
  esv: "English Standard Version",
  nlt: "New Living Translation",
};

// ESV's API terms say each page that uses the text must link to www.esv.org.
export const ESV_SITE = "https://www.esv.org";
// The publisher's permissions page for each translation.
export const PERMISSIONS_URL: Record<Translation, string> = {
  esv: "https://www.crossway.org/permissions/",
  nlt: "https://tyndalechristianresources.tyndale.com/permissions",
};
