// Upozornenia a záložná kópia stránok pre výpadok siete.
self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("push", (event) => {
  let payload = { title: "Severe Weather Slovakia", body: "", url: "/" };
  try {
    if (event.data) payload = { ...payload, ...event.data.json() };
  } catch (e) {
    if (event.data) payload.body = event.data.text();
  }
  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      data: { url: payload.url || "/" },
      // rôzne upozornenia (napr. búrky v dvoch okresoch) sa nesmú navzájom
      // potichu prepísať – zlúčia sa len rovnaké správy
      tag: (payload.title + "|" + payload.body).slice(0, 200),
      renotify: true,
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if ("focus" in client) {
          return client
            .focus()
            .then((c) => (c && "navigate" in c ? c.navigate(url) : null))
            .catch(() => self.clients.openWindow(url));
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});

/* ---------------------------------------------------------------
 * Offline režim: sieť má prednosť, pri výpadku sa použije cache.
 * ------------------------------------------------------------- */
const SWS_CACHE = "sws-offline-v2";
/** Každé vydanie webu má nové názvy súborov; bez stropu by v telefóne stále pribúdali. */
const SWS_CACHE_MAX = 200;

async function storeCopy(req, res) {
  const cache = await caches.open(SWS_CACHE);
  await cache.put(req, res);
  // najstaršie záznamy sú na začiatku; úvodná stránka je záloha pre všetky ostatné, tá ostáva
  const keys = await cache.keys();
  const old = keys
    .filter((k) => new URL(k.url).pathname !== "/")
    .slice(0, Math.max(0, keys.length - SWS_CACHE_MAX));
  await Promise.all(old.map((k) => cache.delete(k)));
}

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("sws-offline-") && k !== SWS_CACHE)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (
          res &&
          res.ok &&
          (req.mode === "navigate" || /\.(js|css|png|jpg|jpeg|svg|webp|woff2?)$/.test(url.pathname))
        ) {
          const copy = res.clone();
          event.waitUntil(storeCopy(req, copy).catch(() => undefined));
        }
        return res;
      })
      .catch(() =>
        caches
          .match(req)
          .then((hit) => hit || (req.mode === "navigate" ? caches.match("/") : undefined)),
      ),
  );
});
