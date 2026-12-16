// AI O'rganamiz — service worker: telefonga o'rnatish uchun.
// Ma'lumotlarni keshlamaymiz (har doim yangi bo'lsin); faqat internet yo'q bo'lsa — "offline" sahifa.
const CACHE = "aio-offline-v1";
const OFFLINE = ["/static/offline.html", "/static/icons/icon-192.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(OFFLINE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  if (req.mode === "navigate") {
    e.respondWith(fetch(req).catch(() => caches.match("/static/offline.html")));
  } else if (req.url.endsWith("/static/icons/icon-192.png")) {
    e.respondWith(fetch(req).catch(() => caches.match(req)));
  }
});
