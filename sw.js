/* Cache simples: a página abre offline e atualiza quando há rede. */
const CACHE = "carteira-v3";   /* v2: descarta cotações que a v1 guardou; v3: cópias limpas da página */
const ARQUIVOS = ["./", "./index.html", "./manifest.json",
                  "./icon-192.png", "./icon-512.png", "./apple-touch-icon.png"];

/* A página tem dois endereços: "./" e "./index.html" (o que o ícone da tela de início
   abre). Na Cloudflare, ./index.html redireciona para ./, e o navegador recusa abrir
   uma página com resposta que veio de redirecionamento: sem internet, o ícone não
   abria o app. Por isso guarda-se uma cópia limpa, nos dois endereços, sempre que a
   página vem da rede. */
const RAIZ = new URL("./", self.location).href;
const PAGINA = new URL("./index.html", self.location).href;

function limpa(r) {
  if (!r || !r.redirected) return Promise.resolve(r);
  return r.blob().then(b => new Response(b, { status: r.status, statusText: r.statusText, headers: r.headers }));
}

function guarda(cache, pedido, resp) {
  const u = (typeof pedido === "string" ? new URL(pedido, self.location).href : pedido.url).split(/[?#]/)[0];
  const chaves = (u === RAIZ || u === PAGINA) ? [RAIZ, PAGINA] : [pedido];
  return limpa(resp).then(r => Promise.all(chaves.map(k => cache.put(k, r.clone()))));
}

self.addEventListener("install", e => {
  /* como addAll: se um arquivo falhar, a instalação falha e a versão anterior continua */
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(ARQUIVOS.map(u =>
    fetch(u).then(r => { if (!r.ok) throw new Error("falhou " + u); return guarda(c, u, r); })
  ))).then(() => self.skipWaiting()));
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
          caches.open(CACHE).then(c => guarda(c, e.request, copia)).catch(() => {});
        }
        return resp;
      })
      .catch(() => caches.match(e.request).then(r => r || caches.match(PAGINA)).then(limpa))
  );
});
