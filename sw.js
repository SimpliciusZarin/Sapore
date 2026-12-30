const prefix = "sapore:" + self.registration.scope + ":",
  cacheName = prefix + "1.1";
self.oninstall = (e) =>
  e.waitUntil(
    caches
      .open(cacheName)
      .then((c) =>
        c.addAll([
          "./",
          "index.html",
          "app.js",
          "style.css",
          "languages.json",
          "icon.png",
          "manifest.webmanifest",
          "vendor/zip.js",
        ]),
      ),
  );
self.onactivate = (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith(prefix) && k !== cacheName)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => clients.claim()),
  );
self.onfetch = (e) =>
  e.respondWith(
    caches
      .open(cacheName)
      .then(async (c) => (await c.match(e.request)) || fetch(e.request)),
  );
