/* Service worker dos Dípticos — guarda o app no aparelho para uso sem internet.
   Para publicar uma versão nova, troque VERSAO aqui e no index.html. */
const VERSAO = "1.3.10";
const CACHE = "dipticos-" + VERSAO;

const ARQUIVOS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./contorno-vivos.png",
  "./contorno-falecidos.png",
  "./fundo-vivos.png",
  "./fundo-falecidos.png",
  "./icon-192.png",
  "./turibulo.png",
  "./turibulo-96.png",
  "./icon-512.png",
  "./apple-touch-icon.png"
];

self.addEventListener("install", ev => {
  ev.waitUntil(
    caches.open(CACHE).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", ev => {
  ev.waitUntil(
    caches.keys()
      // só apaga as caches DESTE app; a cache do hub (vida-ortodoxa-*) não é
      // nossa e apagá-la deixaria o fiel sem o portal quando está sem internet
      .then(nomes => Promise.all(
        nomes.filter(n => n.startsWith("dipticos-") && n !== CACHE)
             .map(n => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

/* rede primeiro para o próprio app (assim a versão nova chega logo);
   cache primeiro para os ícones; sem rede, serve o que está guardado */
self.addEventListener("fetch", ev => {
  const req = ev.request;
  if(req.method !== "GET") return;

  const ehDocumento = req.mode === "navigate" ||
    (req.headers.get("accept") || "").includes("text/html");

  if(ehDocumento){
    ev.respondWith(
      fetch(req)
        .then(resp => {
          const copia = resp.clone();
          caches.open(CACHE).then(c => c.put(req, copia));
          return resp;
        })
        .catch(() => caches.match(req).then(r => r || caches.match("./index.html")))
    );
    return;
  }

  ev.respondWith(
    caches.match(req).then(guardado => {
      if(guardado) return guardado;
      return fetch(req).then(resp => {
        if(resp && resp.status === 200 && resp.type === "basic"){
          const copia = resp.clone();
          caches.open(CACHE).then(c => c.put(req, copia));
        }
        return resp;
      });
    })
  );
});
