/* ERGS Showdown — offline cache (service worker).
   The game files are cached so the app opens instantly (and offline). Joining a game still needs
   the internet, because pupils' devices connect to the teacher's through it. */
'use strict';
const VERSION = 'showdown-6d041d465e';
const CORE = ['./', './index.html', './manifest.webmanifest', './vendor/three.min.js?v=7cff727456', './vendor/peerjs.js?v=de293415a4',
  './icons/icon-32.png', './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-192.png', './icons/icon-maskable-512.png'];
// connection libraries from their CDNs: cached for speed, refreshed in the background
const CDN = [/^https:\/\/cdn\.jsdelivr\.net\/npm\/peerjs@/, /^https:\/\/www\.gstatic\.com\/firebasejs\//];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(CORE); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('showdown-') === 0 && k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
function timeout(ms) { return new Promise(function (_, rej) { setTimeout(function () { rej(new Error('timeout')); }, ms); }); }
self.addEventListener('fetch', function (e) {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    if (req.mode === 'navigate') {
      // the page: newest from the network when online (so updates arrive), cached copy when offline or slow
      e.respondWith(Promise.race([fetch(req), timeout(4000)]).then(function (res) {
        if (res && res.ok) { const copy = res.clone(); caches.open(VERSION).then(function (c) { c.put('./index.html', copy); }); }
        return res;
      }).catch(function () { return caches.match('./index.html'); }));
      return;
    }
    if (url.pathname.endsWith('/sw.js')) return;
    e.respondWith(caches.match(req).then(function (hit) {
      return hit || fetch(req).then(function (res) { if (res && res.ok) { const copy = res.clone(); caches.open(VERSION).then(function (c) { c.put(req, copy); }); } return res; });
    }));
    return;
  }
  if (CDN.some(function (r) { return r.test(req.url); })) {
    e.respondWith(caches.open(VERSION).then(function (c) {
      return c.match(req).then(function (hit) {
        const net = fetch(req).then(function (res) { if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone()); return res; }).catch(function () { return hit; });
        return hit || net;
      });
    }));
  }
});
