/*
 * CreatorLab service worker (Phase 6): shows "What's new" push notifications and opens the right page when tapped.
 * It does not cache pages or handle any other requests.
 */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = { title: "CreatorLab", body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "New in CreatorLab";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "",
      icon: "/brand/app-icon-192.png",
      badge: "/brand/app-icon-192.png",
      data: { url: typeof data.url === "string" && (data.url.startsWith("/") || data.url.startsWith("https://")) ? data.url : "/whats-new" },
      tag: "creatorlab-whats-new",
      renotify: true,
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data && event.notification.data.url ? event.notification.data.url : "/whats-new", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (windows) => {
      // Reuse an open CreatorLab window. navigate() only works on windows this worker controls; for any other
      // (or if it fails) open the page instead, so a tap never does nothing.
      for (const w of windows) {
        if (!w.url.startsWith(self.location.origin)) continue;
        try {
          const moved = "navigate" in w ? await w.navigate(url) : null;
          const target = moved || w;
          if ("focus" in target) return target.focus();
        } catch (e) {
          break;
        }
      }
      return self.clients.openWindow(url);
    })
  );
});
