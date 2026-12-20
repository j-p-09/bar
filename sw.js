/* Ponudba – service worker
   Hrani aplikacijo (stran, ikone) za hiter zagon in delovanje brez povezave.
   Podatki iz baze NE gredo skozi tukaj – vedno pridejo v živo iz Firebase.
   Ob vsaki novi različici se spremeni VERSION, aplikacija pa pokaže »Posodobi«. */
const VERSION = '2026.12.20-3';
const CACHE = 'ponudba-' + VERSION;
const SHELL = ['./', './index.html', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-512-maskable.png', './icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, {cache: 'reload'})))));
  // nova različica počaka, da uporabnik klikne »Posodobi«
});
self.addEventListener('message', e => { if(e.data === 'skipWaiting') self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('ponudba-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if(req.method !== 'GET' || url.origin !== self.location.origin) return;   // baza, prevodi, pisave: mimo
  if(req.mode === 'navigate'){
    // stran: najprej iz predpomnilnika te različice (stabilno), brez povezave vedno deluje
    e.respondWith(caches.match('./index.html').then(r => r || fetch(req)).catch(() => caches.match('./index.html')));
    return;
  }
  e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => {
    if(res.ok){ const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  })));
});
