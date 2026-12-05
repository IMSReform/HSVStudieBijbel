// Reforma Bible / IMS Study Bible — offline service worker
// Shell (the page itself): network-first but with a 3.5 s timeout, then the cached copy,
// so the app opens quickly even on a slow connection and refreshes itself in the background.
// Other same-origin files (maps, big text files, icons): cache-first with background refresh.
var CACHE_NAME = 'reforma-bible-cache-v2';
var ASSETS = ['data/maps/israel.webp', 'data/maps/egypt.webp', 'data/maps/neareast.webp', 'data/maps/mediterranean.webp', 'data/egw_gospels.js'];
self.addEventListener('install', function (event) {
  event.waitUntil(caches.open(CACHE_NAME).then(function (c) {
    return Promise.all(ASSETS.map(function (u) { return c.add(new Request(u, { cache: 'reload' })).catch(function () {}); }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k.indexOf('reforma-bible-cache') === 0 && k !== CACHE_NAME; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});
function networkFirst(req, timeoutMs) {
  return new Promise(function (resolve) {
    var done = false, t = null;
    function fallback() {
      caches.open(CACHE_NAME).then(function (c) {
        return c.match(req, { ignoreSearch: true }).then(function (m) { return m || c.match('index.html') || c.match('./'); });
      }).then(function (m) { if (!done && m) { done = true; resolve(m); } });
    }
    t = setTimeout(fallback, timeoutMs);
    fetch(req).then(function (r) {
      clearTimeout(t);
      if (r && r.ok) { var copy = r.clone(); caches.open(CACHE_NAME).then(function (c) { c.put(req, copy); }).catch(function () {}); }
      if (!done) { done = true; resolve(r); }
    }).catch(function () { clearTimeout(t); fallback(); setTimeout(function () { if (!done) { done = true; resolve(Response.error()); } }, 50); });
  });
}
function staleWhileRevalidate(req) {
  return caches.open(CACHE_NAME).then(function (c) {
    return c.match(req).then(function (hit) {
      var net = fetch(req).then(function (r) { if (r && r.ok) c.put(req, r.clone()); return r; }).catch(function () { return null; });
      if (hit) return hit;
      return net.then(function (r) { return r || Response.error(); });
    });
  });
}
self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (req.mode === 'navigate') { event.respondWith(networkFirst(req, 3500)); return; }
  event.respondWith(staleWhileRevalidate(req));
});
