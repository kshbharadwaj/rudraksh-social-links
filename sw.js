const CACHE_NAME = "rudraksh-pwa-v1";
const APP_URL = new URL("./", self.registration.scope).href;
const INDEX_URL = new URL("./index.html", self.registration.scope).href;
const OFFLINE_URL = new URL("./offline.html", self.registration.scope).href;
const SCOPE_PATH = new URL(self.registration.scope).pathname;
const PRECACHE_URLS = [
  APP_URL,
  INDEX_URL,
  OFFLINE_URL,
  new URL("./manifest.webmanifest", self.registration.scope).href,
  new URL("./assets/background-desktop.jpg", self.registration.scope).href,
  new URL("./assets/background-mobile.png", self.registration.scope).href,
  new URL("./assets/glass-displacement.png", self.registration.scope).href,
  new URL("./assets/profile.jpg", self.registration.scope).href,
  new URL("./assets/vendor/liquidGL.js", self.registration.scope).href,
  new URL("./assets/icons/app-icon.svg", self.registration.scope).href,
  new URL("./assets/icons/icon-180.png", self.registration.scope).href,
  new URL("./assets/icons/icon-192.png", self.registration.scope).href,
  new URL("./assets/icons/icon-512.png", self.registration.scope).href
];
const STATIC_ASSET = /\.(?:css|js|mjs|png|jpe?g|webp|gif|svg|woff2?|ttf|otf|webmanifest)$/i;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.all(PRECACHE_URLS.map(async (url) => {
        const response = await fetch(url, { cache: "reload" });
        if (!response.ok) throw new Error(`Unable to precache ${url}: ${response.status}`);
        await cache.put(url, response);
      }));
    })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.startsWith("rudraksh-pwa-") && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(SCOPE_PATH)) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        const cache = await caches.open(CACHE_NAME);
        if (url.pathname === new URL(APP_URL).pathname || url.pathname === new URL(INDEX_URL).pathname) {
          return (await cache.match(APP_URL)) || (await cache.match(INDEX_URL)) || cache.match(OFFLINE_URL);
        }
        return (await cache.match(OFFLINE_URL)) || Response.error();
      })
    );
    return;
  }

  if (!STATIC_ASSET.test(url.pathname)) return;
  event.respondWith(
    fetch(request, { cache: "no-cache" })
      .then(async (response) => {
        if (response.ok && response.type === "basic") {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());
        }
        return response;
      })
      .catch(async () => {
        const cache = await caches.open(CACHE_NAME);
        return (await cache.match(request, { ignoreSearch: true })) || Response.error();
      })
  );
});
