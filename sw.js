// Bump VERSION whenever you change any file, so phones pick up the update.
const VERSION = 'lt-v72';
const FILES = ['./', './index.html', './styles.css', './app.js', './db.js', './grades.js', './hours.js', './importer.js', './kitchen.js', './lock.js', './minecraft.js', './notes.js', './period.js', './records.js', './Life-Tracker-appliances-template.xlsx', './Life-Tracker-carparts-template.xlsx', './Life-Tracker-cars-template.xlsx', './Life-Tracker-carservices-template.xlsx', './Life-Tracker-collectables-template.xlsx', './Life-Tracker-computers-template.xlsx', './Life-Tracker-dbboard-template.xlsx', './Life-Tracker-emergency-template.xlsx', './Life-Tracker-expenses-template.xlsx', './Life-Tracker-fish-template.xlsx', './Life-Tracker-games-template.xlsx', './Life-Tracker-grades-template.xlsx', './Life-Tracker-mcbuilds-template.xlsx', './Life-Tracker-mctrades-template.xlsx', './Life-Tracker-recipes-template.xlsx', './Life-Tracker-software-template.xlsx', './Life-Tracker-tankmaint-template.xlsx', './Life-Tracker-tanks-template.xlsx', './Life-Tracker-tankwater-template.xlsx', './Life-Tracker-water-template.xlsx', './Life-Tracker-windows-template.xlsx', './Life-Tracker-workhours-template.xlsx', './medical.js', './ui.js', './Life-Tracker-wellness-template.xlsx', './Life-Tracker-medclaims-template.xlsx', './Life-Tracker-medsavings-template.xlsx', './manifest.webmanifest', './app-apple-touch-icon.png', './app-icon-192.png', './app-icon-512.png', './app-icon-maskable-192.png', './app-icon-maskable-512.png', './app-icon-mono-512.png'];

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
