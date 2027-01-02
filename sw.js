// Deixa o jogo abrir sem internet. Troque o número ao publicar uma versão nova.
const C = 'dropou-2', A = ['./', 'index.html', 'estilo.css', 'app.js', 'dados.json', 'manifest.webmanifest', 'icone-192.png', 'icone-512.png', 'fontes/gabarito-latin-wght-normal.woff2', 'fontes/figtree-latin-wght-normal.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(A)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== C).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { if (e.request.method === 'GET' && new URL(e.request.url).origin === location.origin) e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { const c = r.clone(); caches.open(C).then(k => k.put(e.request, c)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }))); });

const AVISOS = 'https://catei-avisos.catei-app.workers.dev';
// O servidor de avisos só dá o toque; o texto é buscado aqui. Se ele não responder, mostra o jogo grátis que está no site.
// O iPhone corta a permissão se um toque não virar aviso na tela, então sempre aparece algum.
self.addEventListener('push', e => e.waitUntil((async () => {
  try {
    const s = await self.registration.pushManager.getSubscription(), r = await fetch(AVISOS + '/recado', { method: 'POST', body: JSON.stringify({ entrega: s.endpoint }), signal: AbortSignal.timeout(8000) });
    if (r.ok) { const m = await r.json(); return await self.registration.showNotification(m.titulo, { body: m.corpo, icon: 'icone-192.png', tag: m.titulo, lang: 'pt-BR', data: m.tela }); }
  } catch (x) {}
  let l = []; try { const t = Date.now(), r = await fetch('gratis.json?t=' + t, { cache: 'no-store', signal: AbortSignal.timeout(8000) }); l = (await r.json()).filter(g => !g.plano && !/surpresa/i.test(g.nome) && Date.parse(g.ini) <= t && Date.parse(g.fim) > t).sort((a, b) => Date.parse(b.ini) - Date.parse(a.ini)); } catch (x) {}
  const g = l[0], fim = g && new Date(g.fim).toLocaleString('pt-BR', { weekday: 'long', hour: 'numeric', minute: '2-digit' });
  await self.registration.showNotification(g ? `${g.nome} tá de graça` : 'Avisos do Dropou', { body: g ? `Pegue na Epic até ${fim}. Depois é seu pra sempre.` : 'Abra pra ver os jogos grátis de hoje.', icon: 'icone-192.png', tag: 'gratis', lang: 'pt-BR' });
})()));
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window' }).then(async l => { const u = new URL('./#' + (/^\w+$/.test(e.notification.data || '') ? e.notification.data : 'inicio'), self.registration.scope).href; if (!l[0]) return self.clients.openWindow(u); await l[0].focus(); return l[0].navigate(u).catch(() => {}); })); });
