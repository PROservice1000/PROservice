/* IMR — Service Worker do aplicativo/cartão (modo offline).
   Guarda o shell do app em cache para o app abrir sem internet.
   Para atualizar o cache nas próximas versões, mude o número em CACHE. */
var CACHE = 'imr-cliente-v4';
var ASSETS = [
  'app-cliente.html',
  'cartao-digital-imr.html',
  'manifest-cliente.json',
  'icon-cliente-192.png',
  'icon-cliente-512.png',
  'icon-cliente-32.png',
  'icon-cliente-pc-192.png',
  'icon-cliente-pc-512.png',
  'apple-touch-icon-cliente.png',
  'cartao-imr.pdf'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) { return c.addAll(ASSETS); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE && /^(imr|pro)-cliente/.test(k); })
        .map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  var url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return; // só arquivos do próprio app
  if (e.request.mode === 'navigate') {
    // Navegação (abrir o app ou o cartão): tenta a rede, cai para o app em cache.
    e.respondWith(
      fetch(e.request).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
        }
        return res;
      }).catch(function () {
        return caches.match(e.request, { ignoreSearch: true }).then(function (hit) { return hit || caches.match('app-cliente.html'); });
      })
    );
    return;
  }
  // Arquivos (ícones, manifest, PDF): cache primeiro, atualiza em segundo plano.
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(function (hit) {
      var net = fetch(e.request).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
        }
        return res;
      }).catch(function () { return hit; });
      return hit || net;
    })
  );
});
