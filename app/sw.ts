/// <reference lib="esnext" />
/// <reference lib="webworker" />
import { defaultCache } from "@serwist/turbopack/worker";
import type { PrecacheEntry, RuntimeCaching, SerwistGlobalConfig } from "serwist";
import { Serwist } from "serwist";
import { LEGACY_API_CACHE, normalisePassageUrl, PASSAGE_CACHE } from "../lib/offline/keys.ts";
import "./sw-push";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

const OFFLINE_PASSAGE = JSON.stringify({
  error: {
    code: "offline",
    message: "This passage isn't downloaded and the device is offline.",
  },
});

// GET /api/passage: a downloaded passage (lib/offline) is answered from the
// device, whatever the query's parameter order; anything else goes to the
// network and is never cached, so only the capped download is ever stored and
// a reader never sees a stale or partly cached passage. Offline and not
// downloaded, the answer is a 503 the pages already handle as "couldn't load".
const passageRoute: RuntimeCaching = {
  matcher: ({ sameOrigin, url }) => sameOrigin && url.pathname === "/api/passage",
  method: "GET",
  handler: async ({ request, url }) => {
    const key = normalisePassageUrl(url);
    if (key) {
      try {
        const cache = await caches.open(PASSAGE_CACHE);
        const stored = await cache.match(new URL(key, self.location.origin).href);
        if (stored) return stored;
      } catch {
        // Storage unavailable: fall through to the network.
      }
    }
    try {
      return await fetch(request);
    } catch {
      return new Response(OFFLINE_PASSAGE, {
        status: 503,
        headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
      });
    }
  },
};

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  // The day reader links to /plan/<id>?day=N; that must find the precached plan
  // page offline. Not every parameter: Next's ?_rsc requests must not match.
  precacheOptions: { ignoreURLParametersMatching: [/^utm_/, /^fbclid$/, /^day$/] },
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  // The passage route must come before defaultCache, whose `/api/*` rule would
  // otherwise keep passage answers for 24 hours.
  runtimeCaching: [passageRoute, ...defaultCache],
  fallbacks: {
    // Any page opened offline that isn't cached falls back to the app shell.
    entries: [
      {
        url: "/",
        matcher({ request }) {
          return request.destination === "document";
        },
      },
    ],
  },
});

// Earlier versions kept passage answers (including whole Bible-reader
// chapters) in defaultCache's "apis" cache. No other GET /api answer exists,
// so drop it: stored Bible text must stay within the download's verse cap.
self.addEventListener("activate", (event) => {
  event.waitUntil(caches.delete(LEGACY_API_CACHE).then(() => undefined));
});

serwist.addEventListeners();
