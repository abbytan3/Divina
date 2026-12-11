import { spawnSync } from "node:child_process";
import { createSerwistRoute } from "@serwist/turbopack";

// Changes with each commit, so a new deploy replaces the cached app shell.
const revision =
  process.env.VERCEL_GIT_COMMIT_SHA ||
  spawnSync("git", ["rev-parse", "HEAD"], { encoding: "utf-8" }).stdout?.trim() ||
  crypto.randomUUID();

/**
 * App pages saved at install, so they open offline (including after a
 * client-side link: if the page's RSC request fails offline, Next falls back to
 * a full page load, which the precache answers). Every URL here must exist in
 * the build: one that answers 404 makes the service worker install fail, and
 * the app then has no offline support at all. /plans and /plan/christmas-week
 * (with /day/1 to /day/7) are added once those pages are on main.
 */
const APP_PAGES = ["/"];

export const { dynamic, dynamicParams, revalidate, generateStaticParams, GET } =
  createSerwistRoute({
    // Build output and public/ are precached automatically; pages and the
    // manifest are not.
    additionalPrecacheEntries: [
      ...APP_PAGES.map((url) => ({ url, revision })),
      { url: "/manifest.webmanifest", revision },
    ],
    swSrc: "app/sw.ts",
    useNativeEsbuild: true,
  });
