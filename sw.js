// Guarda o app no aparelho para abrir sem internet. Atualiza sozinho quando há versão nova.
const CACHE = 'pesponto-v17';
// já na primeira visita: guarda a página e os arquivos que ela usa (assets/...)
self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil((async () => {
    const ca = await caches.open(CACHE);
    try {
      const r = await fetch('./', { cache: 'no-store' });
      const html = await r.clone().text();
      await ca.put('./', r);
      const arqs = [...html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)].map((m) => m[1]);
      await Promise.all(arqs.map((u) => ca.add(u).catch(() => {})));
    } catch { /* sem internet na instalação: guarda nas próximas visitas */ }
  })());
});
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  // rede primeiro (pega versão nova); sem internet usa a cópia guardada
  e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then((ca) => ca.put(e.request, c)); } return r; })
    .catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' ? caches.match('./') : Response.error())));
});
