// Race Staff app (the staff page installed on a phone): opens from the home screen, full screen, even without signal
// (its last saved copy). Online it always loads the newest staff page first, so uploading a new staff.html to GitHub is
// enough: this file does not need to change. The public website is not part of the app. Nothing private is stored here.
var CACHE = 'paskoriyuhan-staff-v2';
var SHELL = ['./staff.html', './manifest-staff.webmanifest', './icons/staff-192.png', './icons/staff-512.png', './icons/apple-touch-icon-staff.png'];
var OFFLINE = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>No signal</title>' +
  '<body style="margin:0;padding:40px 24px;font:16px/1.5 system-ui,sans-serif;text-align:center;background:#f8f4ec;color:#261a1b">' +
  '<h1 style="font-size:24px">📶 No signal</h1><p>Open the staff page once with internet. After that it opens even without signal.</p>' +
  '<button onclick="location.reload()" style="font:inherit;font-weight:700;padding:10px 18px;border:0;border-radius:12px;background:#f2b705">Try again</button></body>';
var STAFF = /\/staff(\.html|\/(index\.html)?)$/i;

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(SHELL.map(function (u) { return c.add(new Request(u, { cache: 'reload' })).catch(function () {}); }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {             // also removes the copies of the older website-wide app
    return Promise.all(keys.filter(function (k) { return k.indexOf('paskoriyuhan-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;            // the spreadsheet, maps, fonts: always straight to the internet
  if (req.mode === 'navigate' || /(\/|\.html)$/.test(url.pathname)) {
    if (STAFF.test(url.pathname)) e.respondWith(page(req, url));   // public website pages: the normal internet, never a saved copy
    return;
  }
  if (/\/(manifest-staff\.webmanifest|icons\/(staff-[\w-]+|apple-touch-icon-staff)\.png)$/.test(url.pathname)) {
    e.respondWith(caches.match(req).then(function (hit) {
      return hit || fetch(req).then(function (res) {
        if (res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
        return res;
      });
    }));
  }
});
function page(req, url) {                                      // newest staff page first; the saved copy without signal
  var key = url.origin + url.pathname;
  function saved() {
    return caches.match(key).then(function (h) { return h || caches.match(new URL('staff.html', self.location.href).href); });
  }
  return new Promise(function (resolve) {
    var done = false;
    function give(res) { if (!done && res) { done = true; resolve(res); } }
    var timer = setTimeout(function () { saved().then(give); }, 6000);     // very weak signal: the saved copy after 6 s
    fetch(req).then(function (res) {
      if (res && res.ok && res.type === 'basic') { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(key, copy); }); }
      clearTimeout(timer); give(res);
    }).catch(function () {
      clearTimeout(timer);
      saved().then(function (h) { give(h || new Response(OFFLINE, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })); });
    });
  });
}
