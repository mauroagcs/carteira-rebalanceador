# -*- coding: utf-8 -*-
"""Monta a pasta do repositório: app + manifest + service worker + ícones."""
import json, os, shutil
from PIL import Image, ImageDraw

OUT = "/home/claude/carteira-app"
shutil.rmtree(OUT, ignore_errors=True)
os.makedirs(OUT)

# ---------------------------------------------------------------- index.html
html = open("/home/claude/app/index.html", encoding="utf-8").read()

PWA_HEAD = '''<link rel="manifest" href="manifest.json">
<meta name="theme-color" content="#0d0d0d">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Carteira">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<link rel="icon" href="icon-192.png">
'''
html = html.replace('<title>', PWA_HEAD + '<title>', 1)

SW_REG = '''
/* registra o service worker: só funciona quando o app é servido por você (https) */
if("serviceWorker" in navigator && location.protocol==="https:"){
  window.addEventListener("load",()=>{
    navigator.serviceWorker.register("sw.js").catch(()=>{});
  });
}
</script>'''
html = html.rsplit("</script>", 1)
html = html[0] + SW_REG + html[1]

open(os.path.join(OUT, "index.html"), "w", encoding="utf-8").write(html)

# ---------------------------------------------------------------- manifest
manifest = {
    "name": "Carteira — Rebalanceador",
    "short_name": "Carteira",
    "description": "Acompanha a carteira e divide o aporte do mês entre os ativos mais distantes do alvo.",
    "start_url": "./index.html",
    "scope": "./",
    "display": "standalone",
    "orientation": "portrait",
    "background_color": "#0d0d0d",
    "theme_color": "#0d0d0d",
    "icons": [
        {"src": "icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any"},
        {"src": "icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any"},
        {"src": "icon-512-maskable.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"},
    ],
}
open(os.path.join(OUT, "manifest.json"), "w", encoding="utf-8").write(
    json.dumps(manifest, ensure_ascii=False, indent=2))

# ---------------------------------------------------------------- service worker
SW = '''/* Cache simples: a página abre offline e atualiza quando há rede. */
const CACHE = "carteira-v1";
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
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  e.respondWith(
    fetch(e.request)
      .then(resp => {
        const copia = resp.clone();
        caches.open(CACHE).then(c => c.put(e.request, copia)).catch(() => {});
        return resp;
      })
      .catch(() => caches.match(e.request).then(r => r || caches.match("./index.html")))
  );
});
'''
open(os.path.join(OUT, "sw.js"), "w", encoding="utf-8").write(SW)

# ---------------------------------------------------------------- ícones
def icone(tamanho, margem_rel=0.0):
    """Rosca de setores, no espírito do gráfico do app."""
    esc = 4
    n = tamanho * esc
    img = Image.new("RGBA", (n, n), (13, 13, 13, 255))
    d = ImageDraw.Draw(img)
    pad = int(n * (0.22 + margem_rel))
    caixa = [pad, pad, n - pad, n - pad]
    fatias = [(0, 130, "#2a78d6"), (130, 215, "#eb6834"),
              (215, 285, "#1baf7a"), (285, 360, "#eda100")]
    for ini, fim, cor in fatias:
        d.pieslice(caixa, ini - 90, fim - 90, fill=cor)
    furo = int((n - 2 * pad) * 0.30)
    centro = n // 2
    d.ellipse([centro - furo, centro - furo, centro + furo, centro + furo],
              fill=(13, 13, 13, 255))
    return img.resize((tamanho, tamanho), Image.LANCZOS)

icone(192).save(os.path.join(OUT, "icon-192.png"))
icone(512).save(os.path.join(OUT, "icon-512.png"))
icone(512, margem_rel=0.07).save(os.path.join(OUT, "icon-512-maskable.png"))
icone(180).save(os.path.join(OUT, "apple-touch-icon.png"))

# ---------------------------------------------------------------- README
README = '''# Carteira — Rebalanceador

App de página única para acompanhar carteiras de investimento e dividir o aporte
do mês entre os ativos mais distantes da posição-alvo.

## Publicar no GitHub Pages

1. Crie um repositório (pode ser privado; o Pages de repositório privado exige
   conta paga — para conta grátis, use um repositório público).
2. Envie **todos** os arquivos desta pasta para a raiz do repositório.
3. No repositório: **Settings → Pages**. Em *Source*, escolha `Deploy from a branch`,
   selecione a branch `main` e a pasta `/ (root)`. Salve.
4. Em um ou dois minutos o endereço aparece na mesma tela, no formato
   `https://SEU-USUARIO.github.io/NOME-DO-REPO/`.

## Instalar no celular

Abra esse endereço no navegador do celular e use **Adicionar à Tela de Início**
(no iPhone, pelo botão de compartilhar do Safari). O app passa a abrir em tela
cheia, com ícone próprio, e funciona sem internet.

## Levar seus dados para cá

Os dados **não** vêm junto com os arquivos: eles ficam guardados no navegador de
cada aparelho. Para transferir:

1. Na versão antiga do app, abra o menu **⋯** ao lado das abas e escolha
   **Exportar dados (backup)**. Toque em *Copiar tudo*.
2. Guarde esse texto onde você conseguir abrir no celular (e-mail para si mesmo,
   bloco de notas sincronizado, arquivo no Drive).
3. Abra esta versão no celular, menu **⋯** → **Importar dados**, cole e confirme.

Faça o mesmo caminho de tempos em tempos como backup: aqui os dados ficam no
armazenamento do navegador, e some se você limpar os dados do site ou trocar de
aparelho.

## Atualizar o app

Substitua o `index.html` no repositório. O service worker busca a rede primeiro,
então a versão nova chega na abertura seguinte. Se quiser forçar, troque o nome
do cache em `sw.js` (`carteira-v1` → `carteira-v2`).

## Arquivos

| Arquivo | Para que serve |
|---|---|
| `index.html` | O app inteiro: interface, cálculos, lista de ativos |
| `manifest.json` | Nome, cores e ícones ao instalar na tela de início |
| `sw.js` | Service worker: faz abrir offline |
| `icon-*.png`, `apple-touch-icon.png` | Ícones |

Ferramenta de organização pessoal. Não é recomendação de investimento.
'''
open(os.path.join(OUT, "README.md"), "w", encoding="utf-8").write(README)

print("Arquivos em", OUT)
for f in sorted(os.listdir(OUT)):
    print("  %-26s %7d bytes" % (f, os.path.getsize(os.path.join(OUT, f))))
