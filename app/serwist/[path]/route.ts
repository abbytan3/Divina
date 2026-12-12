import { spawnSync } from "node:child_process";
import { createSerwistRoute } from "@serwist/turbopack";
import { findPlan, planIds } from "../../plan/plans";

// Changes with each commit, so a new deploy replaces the cached app shell.
const revision =
  process.env.VERCEL_GIT_COMMIT_SHA ||
  spawnSync("git", ["rev-parse", "HEAD"], { encoding: "utf-8" }).stdout?.trim() ||
  crypto.randomUUID();

/**
 * App pages saved at install, so they open offline. Plan pages come from the
 * same functions as each page's generateStaticParams (dynamicParams is false),
 * so a listed URL always exists: one that answered 404 would make the service
 * worker install fail. /bible is left out: its chapters need the network.
 */
const APP_PAGES = [
  "/",
  "/plans",
  // Text size and dark mode live only in Settings, so it has to open offline.
  "/settings",
  "/profile",
  ...planIds().flatMap((planId) => [
    `/plan/${planId}`,
    ...(findPlan(planId)?.days ?? []).map((day) => `/plan/${planId}/day/${day.day}`),
  ]),
];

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
