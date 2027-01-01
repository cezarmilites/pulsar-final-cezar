/* Pulsa 2.0 — service worker simples: cache-first para navegação e
   estáticos, com fallback para o index quando estiver offline. */
const CACHE = "pulsa2-v1";
const STATIC_ASSETS = [
  "/",
  "/index.html",
  "/manifest.webmanifest",
  "/icon.svg",
  "/icon-192.png",
  "/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(STATIC_ASSETS))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  // API e plataforma nunca vão para o cache.
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/__manus__/")) return;

  const isNavigation = request.mode === "navigate";

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(request, { ignoreSearch: true });
      const network = fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            cache.put(request, copy).catch(() => {});
            if (isNavigation) cache.put("/index.html", copy).catch(() => {});
          }
          return response;
        })
        .catch(() => null);

      if (isNavigation) {
        const fresh = await network;
        if (fresh) return fresh;
        const fallback =
          (await cache.match("/index.html")) || (await cache.match("/")) || cached;
        if (fallback) return fallback;
        return Response.error();
      }

      if (cached) return cached;
      const fresh = await network;
      if (fresh) return fresh;
      return Response.error();
    })(),
  );
});
