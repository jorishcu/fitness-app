// Erst das Netz, damit Änderungen sofort ankommen. Ohne Empfang läuft die App aus dem Zwischenspeicher.
const C = 'fitness', F = ['./', 'app.css', 'js/app.js', 'js/plan.js', 'js/calendar.js', 'js/data.js', 'js/charts.js', 'js/google.js', 'js/apple.js', 'js/cloud.js', 'js/tiles.js', 'js/drag.js', 'js/glass.js', 'js/pulse.js', 'js/demo.js', 'fonts/onest.woff2', 'manifest.webmanifest', 'icons/icon-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(F)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const k = r.clone(); caches.open(C).then(c => c.put(e.request, k)); } return r; }).catch(async () => await caches.match(e.request, { ignoreSearch: true }) || Response.error()));
});
