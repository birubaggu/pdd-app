// ============================================================
// Service Worker: офлайн-режим для приложения «Изучение ПДД»
// Стратегия:
//   - Оболочка приложения (HTML/CSS/JS/данные): network-first,
//     чтобы обновления сразу приходили на смартфон.
//   - Картинки вопросов (CDN): cache-first (они не меняются).
// ============================================================

const CACHE_NAME = "pdd-app-v2";

// Файлы оболочки, кэшируемые при установке
const APP_SHELL = [
  "./",
  "./index.html",
  "./css/style.css",
  "./js/app.js",
  "./data/questions.js",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-512-maskable.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET") return;

  // Картинки с CDN вопросов: cache-first (статические, не меняются)
  if (url.hostname === "cdn.pdd-answer.online") {
    event.respondWith(
      caches.match(event.request).then(
        (cached) =>
          cached ||
          fetch(event.request)
            .then((resp) => {
              if (resp && resp.status === 200) {
                const copy = resp.clone();
                caches
                  .open(CACHE_NAME)
                  .then((cache) => cache.put(event.request, copy));
              }
              return resp;
            })
            .catch(() => caches.match("./index.html"))
      )
    );
    return;
  }

  // Оболочка приложения: network-first — всегда свежая версия,
  // при отсутствии сети отдаём из кэша.
  event.respondWith(
    fetch(event.request)
      .then((resp) => {
        if (resp && resp.status === 200 && url.origin === self.location.origin) {
          const copy = resp.clone();
          caches
            .open(CACHE_NAME)
            .then((cache) => cache.put(event.request, copy));
        }
        return resp;
      })
      .catch(() =>
        caches.match(event.request).then((cached) => cached || caches.match("./index.html"))
      )
  );
});