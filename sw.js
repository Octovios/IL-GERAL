// Busca sempre a versão nova; sem internet (ou após 6 s sem resposta), usa a última que abriu.
const CACHE = 'etiquetas-v2';
self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(['./', './manifest.webmanifest', './icones/icone-192.png'])),
  );
});
// O endereço é dividido com outros sites: só apaga versões antigas deste sistema.
self.addEventListener('activate', (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((l) =>
        Promise.all(l.filter((n) => n.startsWith('etiquetas-v') && n != CACHE).map((n) => caches.delete(n))),
      )
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method != 'GET' || u.origin != location.origin) return;
  const chave = u.origin + u.pathname;
  e.respondWith(
    (async () => {
      const c = await caches.open(CACHE);
      try {
        const a = new AbortController(),
          t = setTimeout(() => a.abort(), 6000);
        const r = await fetch(u.href, { cache: 'no-cache', signal: a.signal });
        clearTimeout(t);
        if (!r.ok) throw 0;
        await c.put(chave, r.clone());
        return r;
      } catch {
        return (await c.match(chave)) || Response.error();
      }
    })(),
  );
});
