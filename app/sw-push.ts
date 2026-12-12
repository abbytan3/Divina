/// <reference lib="esnext" />
/// <reference lib="webworker" />
// Push and notification-click handlers (T41). Imported by app/sw.ts.
declare const self: ServiceWorkerGlobalScope;

const DAY_PATH = /^\/plan\/[A-Za-z0-9._-]+\/day\/\d{1,2}$/;

self.addEventListener("push", (event) => {
  let title = "Divina";
  let body = "Your daily reminder. Tap to begin.";
  let url = "/";
  try {
    const data: unknown = event.data?.json();
    if (typeof data === "object" && data !== null) {
      const d = data as Record<string, unknown>;
      if (typeof d.title === "string") title = d.title;
      if (typeof d.body === "string") body = d.body;
      if (typeof d.url === "string" && DAY_PATH.test(d.url)) url = d.url;
    }
  } catch {
    // Unreadable payload: show the plain reminder (iOS needs a notification for every push).
  }
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: "/icons/icon-192.png",
      tag: "divina-daily-reminder",
      data: { url },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const data = event.notification.data as { url?: unknown } | null;
  const path = typeof data?.url === "string" && DAY_PATH.test(data.url) ? data.url : "/";
  const target = new URL(path, self.location.origin).href;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const open = windows.find((w) => new URL(w.url).origin === self.location.origin);
      if (open) {
        try {
          await open.focus();
          await open.navigate(target);
          return;
        } catch {
          // Fall through to a new window.
        }
      }
      await self.clients.openWindow(target);
    })(),
  );
});

export {};
