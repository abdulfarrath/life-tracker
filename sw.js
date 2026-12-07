// Bump VERSION whenever you change any file, so phones pick up the update.
const VERSION = 'lt-v47';
const FILES = ['./', './index.html', './styles.css', './app.js', './db.js', './lock.js', './period.js', './importer.js', './records.js', './grades.js', './minecraft.js', './kitchen.js', './notes.js', './Life-Tracker-expenses-template.xlsx', './Life-Tracker-water-template.xlsx', './Life-Tracker-appliances-template.xlsx', './Life-Tracker-grades-template.xlsx', ...['emergency', 'software', 'dbboard', 'windows', 'computers', 'cars', 'carservices', 'carparts', 'recipes', 'notes', 'tanks', 'tankwater', 'tankmaint', 'fish', 'mcspawner', 'games', 'collectables', 'mcbuilds'].map(k => `./Life-Tracker-${k}-template.xlsx`),
  './manifest.webmanifest', './app-icon-192.png', './app-icon-512.png', './app-icon-mono-512.png', './app-icon-maskable-192.png', './app-icon-maskable-512.png', './app-apple-touch-icon.png'];

self.addEventListener('install', e => {
  // Fetch every file fresh (not from the browser's own cache). One missing file must not stop the update.
  e.waitUntil(caches.open(VERSION).then(c => Promise.all(FILES.map(f =>
    fetch(f, { cache: 'reload' }).then(r => { if (r.ok) return c.put(f, r); }).catch(() => {})))).then(() => self.skipWaiting()));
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
