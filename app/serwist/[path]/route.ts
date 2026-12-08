import { spawnSync } from "node:child_process";
import { createSerwistRoute } from "@serwist/turbopack";

// Changes with each commit, so a new deploy replaces the cached app shell.
const revision =
  process.env.VERCEL_GIT_COMMIT_SHA ||
  spawnSync("git", ["rev-parse", "HEAD"], { encoding: "utf-8" }).stdout?.trim() ||
  crypto.randomUUID();

export const { dynamic, dynamicParams, revalidate, generateStaticParams, GET } =
  createSerwistRoute({
    // Build output and public/ are precached automatically; these two are not.
    additionalPrecacheEntries: [
      { url: "/", revision },
      { url: "/manifest.webmanifest", revision },
    ],
    swSrc: "app/sw.ts",
    useNativeEsbuild: true,
  });
