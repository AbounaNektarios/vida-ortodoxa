/* Vida Ortodoxa — service worker
   Guarda o "shell" do hub para abrir sem internet.
   Os apps abertos em outra pasta têm o seu próprio service worker. */

const CACHE = 'vida-ortodoxa-2.11.32';
const ARQUIVOS = [
  './',
  './index.html',
  './manifest.json',
  './oracoes.json',
  './calendario.json',
  './leituras.json',
  './evangelhos.json',
  './icon-192.png',
  './icon-512.png',
  './icon-512-maskable.png',
  './favicon-32.png',
  './favicon-16.png',
  './apple-touch-icon.png',
  './turibulo.png',
  './icone-regra.png',
  './icone-regra-96.png',
  './icone-confissao.png',
  './icone-confissao-96.png',
  './icone-etiqueta.png',
  './icone-etiqueta-96.png',
  './icone-familia.png',
  './icone-familia-96.png',
  './icone-tradicoes.png',
  './icone-tradicoes-96.png',
  './icone-calendario.png',
  './icone-calendario-96.png',
  './icone-espiritualidade.png',
  './icone-espiritualidade-96.png',
  './icone-leituras.png',
  './icone-leituras-96.png',
  './icone-jejuns.png',
  './icone-jejuns-96.png',
  './icone-livro.png',
  './icone-livro-96.png',
  './cruz-header.png',
  './turibulo-96.png'
];

self.addEventListener('install', evento => {
  evento.waitUntil(
    caches.open(CACHE).then(cache => cache.addAll(ARQUIVOS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', evento => {
  evento.waitUntil(
    caches.keys()
      // só apaga as caches DESTE app: os apps vizinhos (dipticos/) têm as suas
      // e apagá-las deixaria o fiel sem o outro app quando está sem internet
      .then(nomes => Promise.all(
        nomes.filter(n => n.startsWith('vida-ortodoxa-') && n !== CACHE)
             .map(n => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', evento => {
  const pedido = evento.request;
  if (pedido.method !== 'GET') return;
  const url = new URL(pedido.url);
  if (url.origin !== self.location.origin) return;

  // Apps que vivem em subpastas (ex.: dipticos/) trazem o seu próprio service
  // worker. O hub não lhes toca: se guardasse as páginas deles na sua cache,
  // poderia servir uma versão antiga por cima da versão que o próprio app
  // acabou de guardar.
  if (url.pathname.includes('/dipticos/')) return;

  // Áudio: nunca passar pela cache. O <audio> pede o ficheiro por partes
  // (Range) e, servido da cache, o browser perde esse suporte e o ficheiro
  // aparece como indisponível. Vai sempre direto à rede.
  if (url.pathname.includes('/audio/') || pedido.destination === 'audio') return;

  // Navegação: rede primeiro, cache como reserva (para abrir sem internet).
  if (pedido.mode === 'navigate') {
    evento.respondWith(
      fetch(pedido)
        .then(resposta => {
          const copia = resposta.clone();
          caches.open(CACHE).then(c => c.put(pedido, copia));
          return resposta;
        })
        .catch(() => caches.match(pedido).then(r => r || caches.match('./index.html')))
    );
    return;
  }

  // Livro de orações e calendário: rede primeiro, para receber correções e
  // acrescentos; cache como reserva. (Se fosse cache primeiro, o fiel ficaria
  // com o calendário antigo mesmo depois de o actualizarmos.)
  if (url.pathname.endsWith('/oracoes.json') || url.pathname.endsWith('/calendario.json') || url.pathname.endsWith('/leituras.json') || url.pathname.endsWith('/evangelhos.json')) {
    evento.respondWith(
      fetch(pedido)
        .then(resposta => {
          const copia = resposta.clone();
          caches.open(CACHE).then(c => c.put(pedido, copia));
          return resposta;
        })
        .catch(() => caches.match(pedido))
    );
    return;
  }

  // Demais arquivos: cache primeiro.
  evento.respondWith(
    caches.match(pedido).then(encontrado => encontrado || fetch(pedido).then(resposta => {
      const copia = resposta.clone();
      caches.open(CACHE).then(c => c.put(pedido, copia));
      return resposta;
    }))
  );
});
