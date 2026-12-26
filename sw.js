// Service Worker — toată aplicația pornește din copia de pe telefon, a versiunii instalate întregi (vezi „PORNIREA DIN
// TELEFON" mai jos); atingerea notificărilor deschide aplicația.
const CACHE = 'fitness-v242-verificarea-planului';
const PRECACHE = ['./', './index.html', './manifest.json', './motor.js', './generator.js', './analytics.js', './coach.js', './peisaj.js', './desene.js', './instructor.js', './privacy.html', './i18n-en.js',
  './fonts/atkinson-next-latin-ext.woff2',
  './fonts/atkinson-next-latin.woff2',
  './icons/omulet-192.png', './icons/omulet-32.png', './icons/omulet-apple-180.png', './icons/omulet-alb-96.png'];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      // cache:'reload' ocolește HTTP cache-ul GitHub Pages (max-age 10 min) → precache mereu proaspăt
      .then(c => c.addAll(PRECACHE.map(u => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('fitness-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', e => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
  // v196: pagina întreabă cu ce versiune merge (Setări → Versiune); răspunde service worker-ul care a servit-o
  if (e.data && e.data.type === 'VER' && e.source) e.source.postMessage({ type: 'VER', v: CACHE });
});

// PORNIREA DIN TELEFON (v167). Fișierele aplicației se iau din copia de pe telefon, pusă toată odată la instalarea
// versiunii (PRECACHE: dacă lipsește un singur fișier, versiunea nu se instalează și rămâne cea veche, întreagă).
// Așa aplicația pornește imediat și cu semnal slab, și nu se poate amesteca o pagină nouă cu scripturi vechi.
// Versiunea nouă vine când se schimbă acest fișier (CACHE): browserul îl verifică la fiecare deschidere, iar aplicația
// și la fiecare revenire; se instalează în spate și se arată prin „Versiune nouă".
// Ce nu e în copie (alte pagini, fișiere noi) se ia de pe internet și se păstrează; fără internet, pagina aplicației.
function fromCache(req, fallbackUrl) {
  // doar copia versiunii de acum: cât se instalează una nouă, cea veche nu ia nimic din copia celei noi
  const mine = u => caches.open(CACHE).then(c => c.match(u, { ignoreSearch: req.mode === 'navigate', ignoreVary: true }));
  return mine(req).then(r => r || fetch(req).then(resp => {
    // doar răspunsuri bune (nu 404/5xx sau pagina unui portal WiFi)
    if (resp.ok && resp.type === 'basic') {
      const copy = resp.clone();
      caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
    }
    return resp;
  }).catch(() => (fallbackUrl ? mine(fallbackUrl) : Promise.resolve()).then(r2 => r2 || Response.error())));
}

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  // Doar resursele proprii — nimic cross-origin în cache (răspunsuri opace)
  if (url.origin !== self.location.origin) return;
  // sw.js nu trece niciodată prin copie (altfel n-ar mai veni versiunea nouă)
  if (url.pathname.endsWith('/sw.js')) return;
  const isHtml = e.request.mode === 'navigate'
    || url.pathname.endsWith('/') || url.pathname.endsWith('.html')
    || (e.request.headers.get('accept') || '').includes('text/html');
  e.respondWith(fromCache(e.request, isHtml ? './index.html' : null));
});

// ATINGEREA UNEI NOTIFICĂRI (v167): aduce aplicația în față (sau o deschide). Mementoul de copie
// (data.action = 'backup') duce direct la Setări → Copie de siguranță: aplicația deschisă primește un mesaj,
// cea închisă se deschide cu #copie.
self.notifOpen = function (n) {
  try { n.close(); } catch (err) {}
  const act = (n && n.data && n.data.action) || '';
  const scope = self.registration.scope;
  return self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const c = list.filter(x => x.url.indexOf(scope) === 0)[0];
    if (c) {
      if (act) c.postMessage({ type: 'NOTIF_OPEN', action: act });
      return c.focus ? c.focus().catch(() => {}) : undefined;
    }
    return self.clients.openWindow(scope + 'index.html' + (act === 'backup' ? '#copie' : ''));
  });
};
self.addEventListener('notificationclick', e => { e.waitUntil(self.notifOpen(e.notification)); });
