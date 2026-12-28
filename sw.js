// Deixa o jogo abrir sem internet. Troque o número ao publicar uma versão nova.
const C = 'catei-3', A = ['./', 'index.html', 'estilo.css', 'app.js', 'dados.json', 'manifest.webmanifest', 'icone-192.png', 'icone-512.png', 'fontes/gabarito-latin-wght-normal.woff2', 'fontes/figtree-latin-wght-normal.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(A)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== C).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { if (e.request.method === 'GET' && new URL(e.request.url).origin === location.origin) e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { const c = r.clone(); caches.open(C).then(k => k.put(e.request, c)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }))); });
