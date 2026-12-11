/* Cache simples: a página abre offline e atualiza quando há rede. */
const CACHE = "carteira-v2";   /* v2: descarta cotações que a v1 guardou */
const ARQUIVOS = ["./", "./index.html", "./manifest.json",
                  "./icon-192.png", "./icon-512.png", "./apple-touch-icon.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks =>
    Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))
  ).then(() => self.clients.claim()));
});

/* Rede primeiro, cache como reserva: você sempre pega a versão mais nova
   quando há sinal, e o app continua abrindo quando não há. */
/* Só os arquivos do próprio app passam por aqui. Pedidos a outros endereços
   (cotações da AwesomeAPI e da brapi) vão direto para a rede: guardá-los fazia o
   app, sem internet, receber a cotação antiga como se fosse nova. */
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  if (new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then(resp => {
        /* Só guarda resposta boa do próprio site. Com login na frente (Cloudflare
           Access), o login vencido responde "vá para a tela de login"; guardar isso
           apagava a cópia do app, que deixava de abrir sem internet. Erro (404, 500)
           também não substitui a cópia boa. */
        if (resp.ok && resp.type === "basic") {
          const copia = resp.clone();
          caches.open(CACHE).then(c => c.put(e.request, copia)).catch(() => {});
        }
        return resp;
      })
      .catch(() => caches.match(e.request).then(r => r || caches.match("./index.html")))
  );
});
