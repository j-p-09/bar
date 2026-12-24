/* Ponudba – service worker
   - Hrani aplikacijo (stran, ikone), pisave in knjižnice za urejanje slik/izvoz,
     da aplikacija deluje tudi brez povezave.
   - Fotografije in prevode receptov hrani aplikacija sama na napravi (IndexedDB).
   - Podatki iz baze vedno pridejo v živo iz Firebase.
   - Ob vsaki novi različici se spremeni VERSION, aplikacija pa pokaže »Na voljo je nova različica«. */
const VERSION = '2026.12.24-2';
const CACHE = 'ponudba-' + VERSION;
const EXT = 'ponudba-ext-1';   // pisave in knjižnice (ostanejo med različicami)
const SHELL = ['./', './index.html', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-512-maskable.png', './icons/apple-touch-icon.png'];
const EXT_PRELOAD = [
  'https://cdnjs.cloudflare.com/ajax/libs/cropperjs/1.6.2/cropper.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/cropperjs/1.6.2/cropper.min.css',
  'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js'
];
const EXT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com', 'cdnjs.cloudflare.com'];

self.addEventListener('install', e => {
  e.waitUntil(Promise.all([
    caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, {cache: 'reload'})))),
    caches.open(EXT).then(c => Promise.all(EXT_PRELOAD.map(u => c.match(u).then(hit => hit || c.add(u)).catch(() => {}))))
  ]));
  // nova različica počaka, da uporabnik klikne »Posodobi«
});
self.addEventListener('message', e => {
  if(e.data === 'skipWaiting') self.skipWaiting();
  if(e.data === 'version' && e.ports && e.ports[0]) e.ports[0].postMessage(VERSION);
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('ponudba-') && k !== CACHE && k !== EXT).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if(req.method !== 'GET') return;
  if(EXT_HOSTS.includes(url.hostname)){
    // pisave in knjižnice: iz predpomnilnika, v ozadju osveži
    e.respondWith(caches.open(EXT).then(c => c.match(req).then(hit => {
      const net = fetch(req).then(res => { if(res.ok || res.type === 'opaque') c.put(req, res.clone()); return res; }).catch(() => hit);
      return hit || net;
    })));
    return;
  }
  if(url.origin !== self.location.origin) return;   // baza (Firebase) in prevajalnik: vedno v živo
  if(req.mode === 'navigate'){
    e.respondWith(caches.match('./index.html').then(r => r || fetch(req)).catch(() => caches.match('./index.html')));
    return;
  }
  e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => {
    if(res.ok){ const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  })));
});
