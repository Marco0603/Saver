// SERVICE WORKER: a helper script the browser runs in the background.
// Its job here: keep a copy of the app files so Saver opens even with no internet.

const CACHE = "saver-v3";   // change this name if you ever want to force a fresh start
const FILES = ["./", "index.html", "saver.css", "saver.js", "manifest.webmanifest", "icon-192.png", "icon-512.png"];

// INSTALL: the first time, save all the files into the cache
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)));
  self.skipWaiting();
});

// ACTIVATE: delete older caches with a different name
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});

// FETCH: every time the app asks for a file, try the internet first (so updates arrive),
// save a fresh copy, and if the internet fails, use the saved copy.
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  e.respondWith(
    fetch(e.request)
      .then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return res; })
      .catch(() => caches.match(e.request))
  );
});
