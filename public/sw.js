/* My Hood Circle service worker
 * - Caches shell/static assets only
 * - Network-first for navigations so activity/coupon listings stay fresh
 * - Never offline-serves stale discovery pages as if they were live data
 */
const SHELL_CACHE = "mhc-shell-v4";
const SHELL_URLS = [
  "/manifest.webmanifest",
  "/icons/icon-192.png?v=2",
  "/icons/icon-512.png?v=2",
  "/icons/apple-touch-icon.png?v=2",
  "/brand/logo.svg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL_URLS)).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== SHELL_CACHE)
          .map((key) => caches.delete(key)),
      ),
    ).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // HTML navigations: always prefer network for fresh listings
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => response)
        .catch(() =>
          caches.match("/").then((cached) => {
            if (cached) return cached;
            return new Response(
              "<!doctype html><title>My Hood Circle</title><p>You appear to be offline. Please reconnect to see nearby activities.</p>",
              { headers: { "Content-Type": "text/html; charset=utf-8" } },
            );
          }),
        ),
    );
    return;
  }

  // Static icons / brand: cache-first
  if (
    url.pathname.startsWith("/icons/") ||
    url.pathname.startsWith("/brand/") ||
    url.pathname === "/manifest.webmanifest"
  ) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            const copy = response.clone();
            void caches.open(SHELL_CACHE).then((cache) => cache.put(request, copy));
            return response;
          }),
      ),
    );
  }
});
