// Bump VERSION whenever you change any file, so phones pick up the update.
const VERSION = 'lt-v32';
const FILES = ['./', './index.html', './styles.css', './app.js', './db.js', './lock.js', './period.js', './importer.js', './records.js', './grades.js', './minecraft.js', './Life-Tracker-expenses-template.xlsx', './Life-Tracker-water-template.xlsx', './Life-Tracker-appliances-template.xlsx', './Life-Tracker-grades-template.xlsx', ...['emergency', 'software', 'dbboard', 'windows', 'computers', 'cars', 'carservices', 'carparts', 'recipes', 'takeaways', 'tanks', 'tankwater', 'tankmaint', 'fish', 'games', 'collectables', 'mcbuilds'].map(k => `./Life-Tracker-${k}-template.xlsx`),
  './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-mono-512.png', './icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// Open instantly from the saved copy, then refresh the copy in the background.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(async cache => {
    const hit = await cache.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) cache.put(e.request, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  }));
});
