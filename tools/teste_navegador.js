/* Testes do app num navegador de verdade (Chromium, via Playwright).
   Chamado por tools/verificar.py; também roda sozinho:
       node tools/teste_navegador.js index.html

   A rede fica bloqueada durante os testes: nenhuma cotação é buscada, nenhum
   token é usado, e o app é exercitado no caminho em que a busca falha.

   Saída: uma linha por teste, "OK ..." ou "FALHOU ...". Código de saída 0 se
   tudo passou, 1 se algo falhou, 3 se o Playwright não está instalado. */

"use strict";
const path = require("path");

let chromium;
try { ({ chromium } = require("playwright")); }
catch (e) {
  console.log("PULADO: Playwright não encontrado (npm i playwright && npx playwright install chromium).");
  process.exit(3);
}

const arquivo = path.resolve(process.argv[2] || path.join(__dirname, "..", "index.html"));
const URL_APP = "file://" + arquivo;
let falhas = 0;
const ok = m => console.log("OK      " + m);
const falhou = (m, det) => { falhas++; console.log("FALHOU  " + m + (det ? "\n        " + det : "")); };

/* ---------------------------------------------------------------- dados de teste */

// Formato atual (setup 3), com tudo o que o app sabe guardar.
const ESTADO_ATUAL = {
  rate: 5.37, rateEUR: 6.12, rateGBP: 7.01, setup: 3, pricesAt: 1733600000000,
  brapiToken: "token-de-teste", activeId: "cart_br",
  portfolios: [
    { id: "cons", kind: "consolidado", name: "Consolidado", contribution: 0, cur: "BRL", assets: [] },
    { id: "cls", kind: "classes", name: "Classes", contribution: 3000, cur: "BRL", assets: [
      { id: "l1", refId: "cart_br", target: 0.6 },
      { id: "l2", refId: "cart_ex", target: 0.4 } ] },
    { id: "cart_br", kind: "assets", name: "Ações BR", contribution: 1500.5, cur: "BRL", assets: [
      { id: "a1", name: "ITSA4 — Itaúsa", target: 0.35, qty: 412, price: 10.87, cur: "BRL" },
      { id: "a2", name: "KLBN11 — Klabin", target: 0.4, qty: 150, price: 20.31, cur: "BRL" },
      { id: "a3", name: "WEGE3 — WEG", target: 0.25, qty: 0, price: 51.2, cur: "BRL" } ] },
    { id: "cart_ex", kind: "assets", name: "Exterior", contribution: 200, cur: "USD", assets: [
      { id: "b1", name: "VWRA — Vanguard FTSE All-World", target: 0.5, qty: 3.25, price: 140.1, cur: "USD" },
      { id: "b2", name: "VWCE — Vanguard FTSE All-World Acc", target: 0.3, qty: 2, price: 128.4, cur: "EUR" },
      { id: "b3", name: "ISF — iShares FTSE 100", target: 0.2, qty: 10, price: 8.9, cur: "GBP" } ] }
  ]
};

// Formato atual com a fonte do preço: ativos com api:"brapi" e a data em apiEm.
// (ESTADO_ATUAL, sem esses campos, continua valendo: é o formato de antes deles.)
const ESTADO_COM_API = (() => {
  const e = JSON.parse(JSON.stringify(ESTADO_ATUAL));
  const o = {};
  Object.keys(e).forEach(k => { if (k === "brapiToken") o.apiEm = { brapi: 1733600000000 }; o[k] = e[k]; });
  o.portfolios[2].assets[0].api = "brapi";
  o.portfolios[2].assets[1].api = "brapi";
  return o;
})();

// Formato antigo: sem setup, sem kind, sem moeda, sem Classes nem Consolidado.
const ESTADO_ANTIGO = {
  rate: 5.1, activeId: "v1",
  portfolios: [
    { id: "v1", name: "Minhas ações", contribution: 800, assets: [
      { id: "x1", name: "BBAS3 — Banco do Brasil", target: 0.5, qty: 100, price: 27.5 },
      { id: "x2", name: "TAEE11 — Taesa Unit", target: 0.5, qty: 30, price: 35.1 } ] },
    { id: "v2", name: "Stocks", contribution: 0, assets: [
      { id: "y1", name: "AAPL — Apple", target: 1, qty: 2, price: 190, cur: "USD" } ] }
  ]
};

/* ---------------------------------------------------------------- ajudantes */

async function abrir(browser, estadoSalvo) {
  const ctx = await browser.newContext();
  const pg = await ctx.newPage();
  const erros = [];
  pg.on("pageerror", e => erros.push("erro de script: " + e.message));
  pg.on("console", m => {
    if (m.type() !== "error") return;
    const t = m.text();
    if (/Failed to load resource|ERR_FAILED|ERR_INTERNET_DISCONNECTED/.test(t)) return; // rede bloqueada de propósito
    erros.push("console: " + t);
  });
  await pg.route(/^https?:/, r => r.abort());
  if (estadoSalvo !== undefined) {
    await pg.addInitScript(s => {
      if (!sessionStorage.getItem("__semeado")) {
        localStorage.setItem("carteira_state", s);
        sessionStorage.setItem("__semeado", "1");
      }
    }, JSON.stringify(estadoSalvo));
  }
  await pg.goto(URL_APP);
  await pg.waitForTimeout(1200);          // boot + gravação adiada (700 ms)
  return { ctx, pg, erros };
}

const lerSalvo = pg => pg.evaluate(() => JSON.parse(localStorage.getItem("carteira_state") || "null"));
const estadoVivo = pg => pg.evaluate(() => JSON.parse(snapshot()));
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function diffAtivos(antes, depois) {
  const problemas = [];
  antes.portfolios.forEach(p => {
    const q = depois.portfolios.find(x => x.id === p.id);
    if (!q) { problemas.push("carteira sumiu: " + p.name); return; }
    if (q.name !== p.name) problemas.push("nome mudou: " + p.name + " → " + q.name);
    if (q.contribution !== (p.contribution || 0)) problemas.push("aporte mudou em " + p.name);
    (p.assets || []).forEach(a => {
      const b = q.assets.find(x => x.id === a.id);
      if (!b) { problemas.push("ativo sumiu: " + a.name); return; }
      ["name", "target", "qty", "price"].forEach(k => {
        if (b[k] !== a[k]) problemas.push(a.name + ": " + k + " " + a[k] + " → " + b[k]);
      });
      if ((a.cur || "BRL") !== b.cur) problemas.push(a.name + ": moeda " + (a.cur || "BRL") + " → " + b.cur);
    });
  });
  return problemas;
}

/* ---------------------------------------------------------------- cálculo independente */

// Refaz a divisão do aporte a partir dos dados crus, sem usar nada do app.
function esperado(estado, p) {
  const taxa = c => c === "USD" ? estado.rate : c === "EUR" ? estado.rateEUR : c === "GBP" ? estado.rateGBP : 1;
  const valorDe = a => a.qty * a.price * (taxa(a.cur) > 0 ? taxa(a.cur) : 0);
  const linhas = p.kind === "classes"
    ? p.assets.map(l => {
        const src = estado.portfolios.find(x => x.id === l.refId);
        return { alvo: l.target, valor: src ? src.assets.reduce((s, a) => s + valorDe(a), 0) : 0 };
      })
    : p.assets.map(a => ({ alvo: a.target, valor: valorDe(a) }));
  const total = linhas.reduce((s, l) => s + l.valor, 0);
  const tA = taxa(p.cur || "BRL");
  const aporte = Math.max(0, p.contribution) * (tA > 0 ? tA : 1);
  const depois = total + aporte;
  const faltas = linhas.map(l => Math.max(0, l.alvo * depois - l.valor));
  const soma = faltas.reduce((s, f) => s + f, 0);
  return { aporte, faltas, sugestoes: faltas.map(f => soma > 0 ? aporte * f / soma : 0) };
}

// Gerador pseudoaleatório com semente fixa: a mesma rodada sempre testa os mesmos casos.
function gerador(semente) {
  let s = semente >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function estadoAleatorio(rnd, i) {
  const moedas = ["BRL", "BRL", "USD", "EUR", "GBP"];
  const n = 1 + Math.floor(rnd() * 12);
  const pesos = Array.from({ length: n }, () => (rnd() < 0.15 ? 0 : rnd()));
  if (pesos.every(w => w === 0)) pesos[0] = 1;
  const somaP = pesos.reduce((s, w) => s + w, 0);
  const assets = pesos.map((w, k) => ({
    id: "r" + i + "_" + k, name: "ATIV" + k, target: w / somaP,
    qty: rnd() < 0.2 ? 0 : Math.round(rnd() * 5000) / (rnd() < 0.3 ? 100 : 1),
    price: rnd() < 0.05 ? 0 : Math.round(rnd() * 50000) / 100,
    cur: moedas[Math.floor(rnd() * moedas.length)]
  }));
  const p = { id: "p" + i, kind: "assets", name: "Teste " + i,
    contribution: rnd() < 0.1 ? 0 : Math.round(rnd() * 2000000) / 100,
    cur: moedas[Math.floor(rnd() * moedas.length)], assets };
  const p2 = { id: "q" + i, kind: "assets", name: "Outra " + i, contribution: 0, cur: "BRL",
    assets: [{ id: "q" + i + "_0", name: "XPTO11", target: 1, qty: 10, price: 100, cur: "BRL" }] };
  const cls = { id: "c" + i, kind: "classes", name: "Classes", cur: "BRL",
    contribution: Math.round(rnd() * 500000) / 100,
    assets: [{ id: "l" + i + "a", refId: p.id, target: 0.7 }, { id: "l" + i + "b", refId: p2.id, target: 0.3 }] };
  return {
    rate: rnd() < 0.05 ? 0 : 4 + rnd() * 3, rateEUR: 5 + rnd() * 2, rateGBP: 6 + rnd() * 2,
    setup: 3, activeId: p.id,
    portfolios: [{ id: "cons" + i, kind: "consolidado", name: "Consolidado", contribution: 0, assets: [] }, cls, p, p2]
  };
}

/* ---------------------------------------------------------------- service worker */

// Serve o app por http://localhost (onde o service worker é permitido) e simula
// a AwesomeAPI. Abre com internet, guarda o dólar à mão, desliga a internet e
// reabre: o dólar digitado tem de continuar lá e o app tem de dizer que ficou sem rede.
async function testeServiceWorker(browser) {
  const http = require("http"), fs = require("fs");
  const raiz = path.join(__dirname, "..");
  const tipos = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".png": "image/png" };
  let expirado = false;   // simula o login (Cloudflare Access) vencido: tudo vira "vá para a tela de login"
  const servidor = http.createServer((req, res) => {
    if (expirado) { res.writeHead(302, { location: "http://login.invalid/entrar" }); return res.end(); }
    let p = decodeURIComponent(req.url.split("?")[0]);
    const f = (p === "/" || p === "/index.html") ? arquivo : path.join(raiz, path.normalize(p).replace(/^([/\\])+/, ""));
    if (!f.startsWith(raiz) && f !== arquivo) { res.writeHead(403); return res.end(); }
    fs.readFile(f, (e, d) => {
      if (e) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { "content-type": tipos[path.extname(f)] || "application/octet-stream" });
      res.end(d);
    });
  });
  await new Promise(r => servidor.listen(0, "127.0.0.1", r));
  const url = "http://127.0.0.1:" + servidor.address().port + "/index.html";
  const ctx = await browser.newContext({ serviceWorkers: "allow" });
  try {
    await ctx.route(/awesomeapi/, r => r.fulfill({ status: 200, contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify({ USDBRL: { bid: "5.55" }, EURBRL: { bid: "6.10" }, GBPBRL: { bid: "7.20" } }) }));
    await ctx.route(/brapi/, r => r.abort());
    const pg = await ctx.newPage();
    await pg.goto(url); await pg.waitForTimeout(1500);
    await pg.reload(); await pg.waitForTimeout(1500);
    const controlado = await pg.evaluate(() => !!navigator.serviceWorker.controller);
    const online = await pg.evaluate(() => S.rate);
    if (!controlado) { falhou("service worker sem internet", "o service worker não assumiu a página em localhost"); return; }
    await pg.evaluate(() => { S.rate = 1.23; S.pricesAt = Date.now() - 5 * 86400000; save(); });
    await pg.waitForTimeout(300);
    // sem internet: a API simulada também deixa de responder
    await ctx.unroute(/awesomeapi/);
    await ctx.route(/awesomeapi/, r => r.abort("internetdisconnected"));
    await ctx.setOffline(true);
    await pg.reload(); await pg.waitForTimeout(2500);
    const r = await pg.evaluate(async () => {
      const ks = []; for (const n of await caches.keys()) for (const q of await (await caches.open(n)).keys()) ks.push(q.url);
      return { rate: S.rate, recente: Date.now() - S.pricesAt < 60000, status: document.querySelector("#status").textContent,
               abriu: !!document.querySelector("#tbody"), estranhos: ks.filter(u => !u.startsWith(location.origin)) };
    });
    const prob = [];
    if (!controlado) prob.push("service worker não assumiu a página");
    if (online !== 5.55) prob.push("com internet, o dólar não veio da API (" + online + ")");
    if (!r.abriu) prob.push("sem internet, o app não abriu pelo cache");
    if (r.rate !== 1.23) prob.push("sem internet, o dólar digitado virou " + r.rate);
    if (r.recente) prob.push("sem internet, a data dos preços foi para agora");
    if (!/Sem conexão/.test(r.status)) prob.push("rodapé não avisou a falta de conexão: " + r.status);
    if (r.estranhos.length) prob.push("cache guardou endereços de fora: " + r.estranhos.join(", "));
    // login vencido com internet: o site manda para a tela de login, que é outro endereço.
    // Essa resposta não pode substituir a cópia guardada; sem internet, o app tem de abrir.
    await ctx.setOffline(false);
    await ctx.route(/login\.invalid/, r => r.fulfill({ status: 200, contentType: "text/html", body: "<h1>Entrar</h1>" }));
    expirado = true;
    await pg.goto(url).catch(() => {}); await pg.waitForTimeout(1500);
    const login = await pg.evaluate(() => location.hostname + " " + document.body.textContent).catch(e => String(e));
    await ctx.setOffline(true);
    await pg.goto(url).catch(() => {}); await pg.waitForTimeout(2500);
    const venc = await pg.evaluate(() => ({ abriu: !!document.querySelector("#tbody"), rate: typeof S !== "undefined" && S.rate }))
      .catch(e => ({ erro: String(e) }));
    if (!/login\.invalid.*Entrar/.test(login)) prob.push("login vencido não levou à tela de login: " + login);
    if (!venc.abriu || venc.rate !== 1.23) prob.push("depois do login vencido, sem internet, o app não abriu: " + JSON.stringify(venc));
    if (prob.length) falhou("service worker sem internet", prob.join("\n        "));
    else ok("sem internet: abre pelo cache, mantém o dólar digitado e avisa que ficou sem conexão; login vencido não estraga a cópia guardada");
  } finally {
    await ctx.close();
    servidor.close();
  }
}

// Como a Cloudflare (Workers com arquivos estáticos): /index.html responde 307 para /.
// O ícone da tela de início abre /index.html; sem internet, o app tem de abrir, e na
// versão mais nova que já veio (não numa cópia antiga presa ao redirecionamento).
async function testeSWRedirecionado(browser) {
  const http = require("http"), fs = require("fs");
  const raiz = path.join(__dirname, "..");
  const tipos = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".png": "image/png" };
  let versao = "v1";
  const servidor = http.createServer((req, res) => {
    const p = decodeURIComponent(req.url.split("?")[0]);
    if (p === "/index.html") { res.writeHead(307, { location: "/" }); return res.end(); }
    if (p === "/") {
      const html = fs.readFileSync(arquivo, "utf8").replace("</body>", `<i id="versaoteste">${versao}</i></body>`);
      res.writeHead(200, { "content-type": "text/html" }); return res.end(html);
    }
    const f = path.join(raiz, path.normalize(p).replace(/^([/\\])+/, ""));
    if (!f.startsWith(raiz)) { res.writeHead(403); return res.end(); }
    fs.readFile(f, (e, d) => {
      if (e) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { "content-type": tipos[path.extname(f)] || "application/octet-stream" }); res.end(d);
    });
  });
  await new Promise(r => servidor.listen(0, "127.0.0.1", r));
  const base = "http://127.0.0.1:" + servidor.address().port;
  const ctx = await browser.newContext({ serviceWorkers: "allow" });
  try {
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    const pg = await ctx.newPage();
    await pg.goto(base + "/index.html"); await pg.waitForTimeout(1500);
    await pg.reload(); await pg.waitForTimeout(1500);
    const controlado = await pg.evaluate(() => !!navigator.serviceWorker.controller);
    versao = "v2";                                  // publicou versão nova; o usuário abre pelo ícone com internet
    await pg.goto(base + "/index.html"); await pg.waitForTimeout(1500);
    await ctx.setOffline(true);
    const prob = [];
    for (const p of ["/index.html", "/"]) {
      const erro = await pg.goto(base + p).then(() => null).catch(e => String(e).split("\n")[0]);
      await pg.waitForTimeout(800);
      const r = erro ? { erro } : await pg.evaluate(() => ({ abriu: !!document.querySelector("#tbody"),
        versao: (document.querySelector("#versaoteste") || {}).textContent })).catch(e => ({ erro: String(e) }));
      if (!r.abriu) prob.push("sem internet, " + p + " não abriu: " + JSON.stringify(r));
      else if (r.versao !== "v2") prob.push("sem internet, " + p + " abriu a versão antiga (" + r.versao + ")");
    }
    if (!controlado) prob.push("service worker não assumiu a página");
    if (prob.length) falhou("sem internet com redirecionamento (Cloudflare)", prob.join("\n        "));
    else ok("sem internet com /index.html redirecionado para / (Cloudflare): o ícone abre o app, na versão mais nova");
  } finally {
    await ctx.close();
    servidor.close();
  }
}

/* ---------------------------------------------------------------- toque */

// Dedo simulado num iPhone: encostar, segurar, mover e soltar, via eventos de toque reais.
async function testeToque(browser) {
  const { devices } = require("playwright");
  const ctx = await browser.newContext(devices["iPhone 13"]);
  const pg = await ctx.newPage();
  const erros = [];
  pg.on("pageerror", e => erros.push(e.message));
  try {
    await pg.route(/^https?:/, r => r.abort());
    await pg.goto(URL_APP); await pg.waitForTimeout(400);
    await pg.evaluate(() => {
      const assets = [];
      for (let i = 0; i < 25; i++) assets.push({ id: "a" + i, name: "ATV" + String(i).padStart(2, "0") + "3 — Empresa " + i,
        target: 0.04, qty: 10 + i, price: 10, cur: "BRL" });
      applyRaw({ rate: 5, setup: 3, activeId: "p", portfolios: [
        { id: "c", kind: "consolidado", name: "Consolidado", assets: [] },
        { id: "p", kind: "assets", name: "Longa", assets }] });
      renderAll();
    });
    const cdp = await ctx.newCDPSession(pg);
    const toque = (t, pts) => cdp.send("Input.dispatchTouchEvent", { type: t, touchPoints: pts });
    const centro = async sel => {
      await pg.locator(sel).scrollIntoViewIfNeeded(); await pg.waitForTimeout(150);
      const bb = await pg.locator(sel).boundingBox(); return { x: bb.x + bb.width / 2, y: bb.y + bb.height / 2 };
    };
    const estado = () => pg.evaluate(() => {
      const r = $("#menu").getBoundingClientRect();
      return { menu: !$("#menu").hidden, editando: !!editingId, n: active().assets.length,
        ordem: active().assets.slice(0, 3).map(a => a.id).join(","), selId,
        dentro: r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth };
    });
    const fecharTudo = async () => {
      await pg.evaluate(() => { closeMenu(); const i = document.querySelector("#tbody input.fill:not(.num)"); if (i) i.blur(); });
      await pg.waitForTimeout(400);
    };
    const prob = [];
    let p, e;

    p = await centro("#tbody tr:nth-child(2) .namedisp");
    await toque("touchStart", [p]); await pg.waitForTimeout(600); await toque("touchEnd", []); await pg.waitForTimeout(300);
    e = await estado();
    if (!(e.menu && !e.editando && e.selId === "a1")) prob.push("segurar e soltar não abriu o menu da linha certa: " + JSON.stringify(e));
    if (e.menu) {
      await pg.locator("#menu button", { hasText: "Excluir" }).tap(); await pg.waitForTimeout(300);
      e = await estado();
      if (e.n !== 24 || e.ordem.includes("a1")) prob.push("Excluir pelo menu não removeu a linha certa");
      await pg.evaluate(() => doUndo()); await pg.waitForTimeout(200);
    }
    await fecharTudo();

    p = await centro("#tbody tr:nth-child(1) .namedisp");
    const p3 = await centro("#tbody tr:nth-child(3) .namedisp");
    p = await centro("#tbody tr:nth-child(1) .namedisp");
    await toque("touchStart", [p]); await pg.waitForTimeout(600);
    for (let k = 1; k <= 6; k++) { await toque("touchMove", [{ x: p.x, y: p.y + (p3.y - p.y) * k / 6 }]); await pg.waitForTimeout(30); }
    await toque("touchEnd", []); await pg.waitForTimeout(300);
    e = await estado();
    if (e.menu || e.editando || e.ordem.startsWith("a0")) prob.push("segurar e arrastar não reordenou ou abriu algo: " + JSON.stringify(e));
    await fecharTudo();

    p = await centro("#tbody tr:nth-child(5) .namedisp");
    await toque("touchStart", [p]); await pg.waitForTimeout(60); await toque("touchEnd", []); await pg.waitForTimeout(400);
    e = await estado();
    if (!e.editando || e.menu) prob.push("toque rápido não abriu a edição: " + JSON.stringify(e));
    await fecharTudo();

    p = await centro("#tbody tr:nth-child(6) .namedisp");
    await toque("touchStart", [p]);
    for (let k = 1; k <= 8; k++) { await toque("touchMove", [{ x: p.x, y: p.y - k * 12 }]); await pg.waitForTimeout(16); }
    await toque("touchEnd", []); await pg.waitForTimeout(600);
    e = await estado();
    if (e.menu || e.editando) prob.push("rolar começando no nome abriu algo: " + JSON.stringify(e));
    await fecharTudo();

    p = await centro("#tbody tr:nth-child(7) .namedisp");
    await toque("touchStart", [p]); await pg.waitForTimeout(600); await toque("touchCancel", []); await pg.waitForTimeout(300);
    if ((await estado()).menu) prob.push("gesto cancelado pelo sistema abriu o menu");
    await fecharTudo();

    await pg.evaluate(() => { const r = document.querySelector("#tbody tr:last-child").getBoundingClientRect(); window.scrollBy(0, r.bottom - innerHeight + 4); });
    await pg.waitForTimeout(200);
    const bb = await pg.locator("#tbody tr:last-child .namedisp").boundingBox();
    p = { x: bb.x + bb.width / 2, y: bb.y + bb.height / 2 };
    await toque("touchStart", [p]); await pg.waitForTimeout(600); await toque("touchEnd", []); await pg.waitForTimeout(300);
    e = await estado();
    if (!e.menu || !e.dentro) prob.push("menu da última linha não abriu inteiro na tela: " + JSON.stringify(e));
    await fecharTudo();

    prob.push(...erros);
    if (prob.length) falhou("toque no iPhone", prob.join("\n        "));
    else ok("toque no iPhone: segurar e soltar abre o menu (excluir funciona); arrastar, tocar e rolar seguem iguais");
  } finally {
    await ctx.close();
  }
}

/* Cotações da B3 só no botão ↻ Preços, com a brapi simulada:
   plano = "gratis" (lote recusado), "parcial" (lote responde só o primeiro) ou "token" (401). */
async function testeCotacoes(browser, plano) {
  const { ctx, pg, erros } = await abrir(browser, ESTADO_ATUAL);   // ao abrir, a rede está bloqueada
  const pedidos = [];
  const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Authorization",
                 "Content-Type": "application/json" };
  const PRECOS = { ITSA4: 11.11, KLBN11: 22.22, WEGE3: 55.55 };
  const av = [];        // consultas à Alpha Vantage: { sym, url, t }
  await pg.unroute(/^https?:/);
  await pg.route(/^https?:/, r => {
    const req = r.request(), url = req.url();
    if (req.method() === "OPTIONS") return r.fulfill({ status: 204, headers: CORS });
    if (/awesomeapi/.test(url)) return r.fulfill({ status: 200, headers: CORS, body: JSON.stringify({
      USDBRL: { bid: "5.50" }, EURBRL: { bid: "6.40" }, GBPBRL: { bid: "7.30" } }) });
    if (/www\.alphavantage\.co/.test(url)) {
      const u = new URL(url), sym = u.searchParams.get("symbol");
      av.push({ sym, url, t: Date.now(), auth: req.headers()["authorization"] || "" });
      // "parcial": a cota do dia já acabou; senão VWRA.LON tem preço e VWCE.DEX volta vazio
      const corpo = plano === "parcial" ? { Information: "Thank you for using Alpha Vantage! ... 25 requests per day" }
                  : sym === "VWRA.LON" ? { "Global Quote": { "01. symbol": sym, "05. price": "150.5000" } }
                  : { "Global Quote": {} };
      return r.fulfill({ status: 200, headers: CORS, body: JSON.stringify(corpo) });
    }
    if (/brapi\.dev/.test(url)) {
      const tks = decodeURIComponent(url.split("/quote/")[1].split("?")[0]).split(",");
      pedidos.push({ tks, url, auth: req.headers()["authorization"] || "" });
      if (plano === "token") return r.fulfill({ status: 401, headers: CORS, body: '{"error":true}' });
      if (tks.length > 1 && plano === "gratis")
        return r.fulfill({ status: 400, headers: CORS, body: '{"error":true,"message":"plano"}' });
      const usa = plano === "parcial" ? tks.slice(0, 1) : tks;
      return r.fulfill({ status: 200, headers: CORS, body: JSON.stringify({
        results: usa.map(t => ({ symbol: t, regularMarketPrice: PRECOS[t] })) }) });
    }
    return r.abort();
  });
  const prob = [];
  try {
    // reabrir com a rede simulada: só moedas, nenhuma consulta à brapi
    const antes = await pg.evaluate(() => S.pricesAt);
    await pg.reload(); await pg.waitForTimeout(1200);
    const ab = await pg.evaluate(() => ({ rate: S.rate, pricesAt: S.pricesAt,
      precos: S.portfolios[2].assets.map(a => a.price), botao: !$("#buscarprecos").hidden }));
    if (pedidos.length) prob.push("abrir o app consultou a brapi");
    if (av.length) prob.push("abrir o app consultou a Alpha Vantage");
    if (plano !== "token") await pg.evaluate(() => {
      S.avKey = "chave-av-teste";
      // VWRA com preço da Alpha Vantage de ontem: na busca de hoje é pedido de novo
      S.portfolios.find(p => p.id === "cart_ex").assets[0].api = "alphavantage";
      S.apiEm = { alphavantage: Date.now() - 86400000 };
    });
    if (ab.rate !== 5.5) prob.push("dólar não atualizou ao abrir: " + ab.rate);
    if (ab.pricesAt !== antes) prob.push("abrir marcou os preços como atualizados");
    if (!ab.botao) prob.push("botão ↻ Preços não aparece na aba de ativos");
    const buscar = async () => {
      await pg.click("#buscarprecos");
      await pg.waitForFunction(() => !$("#buscarprecos").disabled && !buscando, null, { timeout: 20000 });
      await pg.waitForTimeout(100);
    };
    await buscar();
    const r = await pg.evaluate(() => ({
      precos: S.portfolios[2].assets.map(a => a.price), status: $("#status").textContent,
      travados: document.querySelectorAll("#tbody .auto").length,
      editaveis: document.querySelectorAll("#tbody input.num").length }));
    if (pedidos.some(p => /token-de-teste/.test(p.url))) prob.push("token apareceu na URL");
    if (av.some(c => c.auth)) prob.push("chave da brapi foi para a Alpha Vantage");
    if (pedidos.some(p => /chave-av-teste/.test(p.url))) prob.push("chave da Alpha Vantage foi para a brapi");
    if (plano === "token" && av.length) prob.push("sem chave da Alpha Vantage, consultou mesmo assim");
    if (plano !== "token") {
      const ex = await pg.evaluate(() => ({ a: S.portfolios.find(p => p.id === "cart_ex").assets.map(x => [x.price, x.api || ""]),
        status: $("#status").textContent }));
      const syms = av.slice(0, 2).map(c => c.sym).join();
      const ritmo = av.slice(1).every((c, i) => c.t - av[i].t >= 1000);
      if (!av.every(c => /apikey=chave-av-teste/.test(c.url))) prob.push("chave da Alpha Vantage não foi na consulta");
      if (!/VWRA\.LON/.test(syms) || (plano === "gratis" && !/VWCE\.DEX/.test(syms))) prob.push("códigos pedidos à Alpha Vantage: " + syms);
      if (av.some(c => /ISF/.test(c.sym))) prob.push("ISF (fora da lista) foi pedido à Alpha Vantage");
      const daB3 = av.filter(c => /^(ITSA4|KLBN11|WEGE3)/.test(c.sym));
      if (daB3.length) prob.push("código da B3 pedido à Alpha Vantage: " + daB3.map(c => c.sym));
      if (!ritmo) prob.push("consultas à Alpha Vantage com menos de 1 s de intervalo");
      if (plano === "gratis") {
        if (ex.a[0][0] !== 150.5 || ex.a[0][1] !== "alphavantage") prob.push("VWRA não veio da Alpha Vantage: " + JSON.stringify(ex.a));
        if (ex.a[1][1]) prob.push("VWCE sem retorno ficou marcado");
        if (!/Sem retorno para: .*VWCE/.test(ex.status)) prob.push("aviso não citou VWCE: " + ex.status);
        await pg.evaluate(() => { S.activeId = "cart_ex"; renderAll(); });
        const azul = await pg.evaluate(() => {
          const i = document.querySelector("#tbody input.api");
          return { n: document.querySelectorAll("#tbody input.api").length,
                   cor: i && i.style.getPropertyValue("--apicor"), leg: $("#legapi").textContent };
        });
        if (azul.n !== 1 || azul.cor !== "var(--s1)") prob.push("contorno azul: " + JSON.stringify(azul));
        if (!/Alpha Vantage, \d\d\/\d\d/.test(azul.leg)) prob.push("legenda sem a Alpha Vantage: " + azul.leg);
        await pg.evaluate(() => { S.activeId = "cart_br"; renderAll(); });
      } else {
        if (ex.a.some(x => x[1])) prob.push("cota esgotada marcou preço");
        if (!/cota diária da Alpha Vantage acabou antes de: VWRA/.test(ex.status)) prob.push("aviso de cota: " + ex.status);
      }
    }
    if (!pedidos.length || !pedidos.every(p => p.auth === "Bearer token-de-teste")) prob.push("token não foi no cabeçalho");
    if (plano === "token") {
      if (!/recusou a chave/.test(r.status)) prob.push("token recusado sem aviso: " + r.status);
      if (r.precos.join() !== "10.87,20.31,51.2") prob.push("token recusado mexeu nos preços");
    } else {
      if (r.precos.join() !== "11.11,22.22,55.55") prob.push("preços não vieram: " + r.precos);
      const marca = await pg.evaluate(() => ({
        contornos: document.querySelectorAll("#tbody input.api").length,
        legenda: $("#legapi").hidden ? "" : $("#legapi").textContent,
        salvo: JSON.parse(snapshot()) }));
      if (marca.contornos !== 3) prob.push("contorno verde em " + marca.contornos + " preço(s), esperado 3");
      if (!/preço da brapi, \d\d\/\d\d às \d\d:\d\d/.test(marca.legenda)) prob.push("legenda: '" + marca.legenda + "'");
      if (!marca.salvo.apiEm || !(marca.salvo.apiEm.brapi > 0) ||
          marca.salvo.portfolios[2].assets.some(a => a.api !== "brapi")) prob.push("fonte do preço não foi salva");
      // digitar um preço tira o contorno só daquele ativo
      const ip = pg.locator("#tbody tr:nth-child(1) input.api");
      await ip.fill("12,5");
      const depois = await pg.evaluate(() => ({ n: document.querySelectorAll("#tbody input.api").length,
        api: S.portfolios[2].assets[0].api, preco: S.portfolios[2].assets[0].price }));
      if (depois.n !== 2 || depois.api || depois.preco !== 12.5) prob.push("preço digitado manteve o contorno: " + JSON.stringify(depois));
      if (r.travados) prob.push("preço ficou travado");
      if (r.editaveis < 9) prob.push("campos de preço não editáveis");
      const lotes = pedidos.filter(p => p.tks.length > 1).length;
      // segunda busca: já sabe que é um por vez, não tenta o lote de novo
      await buscar();
      const lotes2 = pedidos.filter(p => p.tks.length > 1).length;
      if (plano === "gratis") {
        const vwra = av.filter(c => c.sym === "VWRA.LON").length, vwce = av.filter(c => c.sym === "VWCE.DEX").length;
        if (vwra !== 1 || vwce !== 2) prob.push("segundo toque no dia: VWRA pedido " + vwra + "x (esperado 1), VWCE " + vwce + "x (esperado 2)");
      }
      if (lotes !== 1 || lotes2 !== 1) prob.push("lote tentado " + lotes2 + " vez(es); devia ser 1");
      // desfazer volta os preços (e as marcas) de antes da busca
      await pg.evaluate(() => { S.portfolios[2].assets[0].price = 99; });
      await pg.evaluate(() => doUndo());
      const desfeito = await pg.evaluate(() => S.portfolios[2].assets.map(a => a.price).join());
      // antes da segunda busca, o primeiro preço tinha sido digitado (12,5)
      if (desfeito !== "12.5,22.22,55.55") prob.push("desfazer a busca deu " + desfeito);
    }
    await pg.evaluate(() => { S.activeId = "cls"; renderAll(); });
    if (!(await pg.evaluate(() => $("#buscarprecos").hidden))) prob.push("botão aparece na aba de classes");
  } finally {
    prob.push(...erros);
    await ctx.close();
  }
  const nome = { gratis: "plano que recusa lote", parcial: "lote respondido em parte", token: "token recusado" }[plano];
  if (prob.length) falhou("cotações da B3 (" + nome + ")", prob.join("\n        "));
  else ok("cotações da B3 (" + nome + "): só no botão, token no cabeçalho, " +
          (plano === "token" ? "aviso claro e preços intactos" : "um por vez quando preciso, editável e desfazível") +
          (plano === "gratis" ? "; Alpha Vantage: 1 por segundo, contorno azul, sem retorno avisado" :
           plano === "parcial" ? "; Alpha Vantage com cota esgotada avisa e não mexe" : ""));
}


/* Finnhub (EUA): chave só no cabeçalho, contorno roxo, EUA fora da Alpha Vantage
   quando há chave do Finnhub; sem ela, os EUA voltam para a Alpha Vantage. */
async function testeFinnhub(browser) {
  const { ctx, pg, erros } = await abrir(browser, ESTADO_ATUAL);
  const CORS = { "Access-Control-Allow-Origin": "*",
                 "Access-Control-Allow-Headers": "Authorization, X-Finnhub-Token",
                 "Content-Type": "application/json" };
  const fh = [], av = [];
  await pg.unroute(/^https?:/);
  await pg.route(/^https?:/, r => {
    const req = r.request(), url = req.url();
    if (req.method() === "OPTIONS") return r.fulfill({ status: 204, headers: CORS });
    if (/awesomeapi/.test(url)) return r.fulfill({ status: 200, headers: CORS, body: JSON.stringify({
      USDBRL: { bid: "5.50" }, EURBRL: { bid: "6.40" }, GBPBRL: { bid: "7.30" } }) });
    if (/finnhub\.io/.test(url)) {
      const sym = new URL(url).searchParams.get("symbol"), tok = req.headers()["x-finnhub-token"] || "";
      fh.push({ sym, url, tok });
      if (tok !== "chave-fh-teste") return r.fulfill({ status: 401, headers: CORS, body: '{"error":"Invalid API key"}' });
      const c = sym === "VOO" ? 512.34 : 0;       // AAPL: código "desconhecido" (c=0)
      return r.fulfill({ status: 200, headers: CORS, body: JSON.stringify({ c, d: 0, dp: 0, h: c, l: c, o: c, pc: c, t: 1 }) });
    }
    if (/www\.alphavantage\.co/.test(url)) {
      const sym = new URL(url).searchParams.get("symbol");
      av.push(sym);
      const corpo = sym === "VWRA.LON" ? { "Global Quote": { "05. price": "150.5000" } }
                  : sym === "VOO" ? { "Global Quote": { "05. price": "500.0000" } } : { "Global Quote": {} };
      return r.fulfill({ status: 200, headers: CORS, body: JSON.stringify(corpo) });
    }
    if (/brapi\.dev/.test(url)) return r.fulfill({ status: 200, headers: CORS, body: '{"results":[]}' });
    return r.abort();
  });
  const prob = [];
  const buscar = async () => {
    await pg.click("#buscarprecos");
    await pg.waitForFunction(() => !$("#buscarprecos").disabled && !buscando, null, { timeout: 20000 });
    await pg.waitForTimeout(100);
  };
  const ex = () => pg.evaluate(() => ({ a: S.portfolios.find(p => p.id === "cart_ex").assets.map(x => [x.name.split(" ")[0], x.price, x.api || ""]),
    status: $("#status").textContent }));
  try {
    await pg.reload(); await pg.waitForTimeout(1200);
    if (fh.length) prob.push("abrir o app consultou o Finnhub");
    await pg.evaluate(() => {
      const c = S.portfolios.find(p => p.id === "cart_ex");
      c.assets.push({ id: "b4", name: "VOO — Vanguard S&P 500", target: 0, qty: 1, price: 480, cur: "USD" },
                    { id: "b5", name: "AAPL", target: 0, qty: 2, price: 200, cur: "USD" },
                    { id: "b6", name: "O", target: 0, qty: 5, price: 55, cur: "BRL" });   // moeda errada: não vai
      S.avKey = "chave-av-teste"; S.fhKey = "chave-fh-teste";
      S.activeId = "cart_ex"; renderAll();
    });
    await buscar();
    let e = await ex();
    if (!fh.length || !fh.every(c => c.tok === "chave-fh-teste")) prob.push("chave do Finnhub não foi no cabeçalho");
    if (fh.some(c => /chave-fh-teste|token=/.test(c.url))) prob.push("chave do Finnhub apareceu no endereço");
    const pedFH = fh.map(c => c.sym).sort().join();
    if (pedFH !== "AAPL,VOO") prob.push("pedidos ao Finnhub: " + pedFH + " (esperado AAPL,VOO)");
    if (av.some(s => /^(VOO|AAPL|O)$/.test(s))) prob.push("com chave do Finnhub, EUA foram para a Alpha Vantage: " + av);
    if (!av.includes("VWRA.LON")) prob.push("irlandês não foi para a Alpha Vantage: " + av);
    const voo = e.a.find(x => x[0] === "VOO"), aapl = e.a.find(x => x[0] === "AAPL");
    if (voo[1] !== 512.34 || voo[2] !== "finnhub") prob.push("VOO não veio do Finnhub: " + JSON.stringify(voo));
    if (aapl[2]) prob.push("AAPL sem retorno ficou marcado");
    if (!/Sem retorno para: .*AAPL/.test(e.status)) prob.push("aviso não citou AAPL: " + e.status);
    if (!/1 do Finnhub/.test(e.status)) prob.push("aviso sem a contagem do Finnhub: " + e.status);
    const roxo = await pg.evaluate(() => ({
      cores: [...document.querySelectorAll("#tbody input.api")].map(i => i.style.getPropertyValue("--apicor")).sort().join(),
      leg: $("#legapi").textContent, salvo: JSON.parse(snapshot()).fhKey }));
    if (roxo.cores !== "var(--s1),var(--s16)") prob.push("contornos: " + roxo.cores + " (esperado azul e roxo)");
    if (!/preço do Finnhub, \d\d\/\d\d/.test(roxo.leg)) prob.push("legenda sem o Finnhub: " + roxo.leg);
    if (roxo.salvo !== "chave-fh-teste") prob.push("chave do Finnhub não foi guardada no aparelho");
    // chave recusada: aviso e nenhum preço mexido
    const n0 = fh.length;
    await pg.evaluate(() => { S.fhKey = "chave-ruim"; });
    await buscar();
    e = await ex();
    if (!/Finnhub recusou a chave/.test(e.status)) prob.push("chave recusada sem aviso: " + e.status);
    if (fh.length !== n0 + 1) prob.push("com a chave recusada, continuou consultando (" + (fh.length - n0) + ")");
    if (e.a.find(x => x[0] === "VOO")[1] !== 512.34) prob.push("chave recusada mexeu no preço");
    // sem chave do Finnhub: EUA voltam para a Alpha Vantage, com dica
    await pg.evaluate(() => { S.fhKey = ""; });
    const n1 = fh.length;
    await buscar();
    e = await ex();
    if (fh.length !== n1) prob.push("sem chave, consultou o Finnhub");
    if (!av.includes("VOO") || !av.includes("AAPL")) prob.push("sem chave do Finnhub, EUA não foram para a Alpha Vantage: " + av);
    if (av.includes("O")) prob.push("REIT com moeda errada foi consultado");
    const voo2 = e.a.find(x => x[0] === "VOO");
    if (voo2[1] !== 500 || voo2[2] !== "alphavantage") prob.push("VOO pela Alpha Vantage: " + JSON.stringify(voo2));
    if (!/chave gratuita do Finnhub/.test(e.status)) prob.push("sem dica do Finnhub: " + e.status);
    if (JSON.parse(await pg.evaluate(() => snapshot())).fhKey !== undefined) prob.push("chave vazia entrou nos dados salvos");
  } finally {
    prob.push(...erros);
    await ctx.close();
  }
  if (prob.length) falhou("cotações dos EUA (Finnhub)", prob.join("\n        "));
  else ok("cotações dos EUA (Finnhub simulado): chave só no cabeçalho, contorno roxo, EUA fora da Alpha Vantage; " +
          "chave recusada avisa e não mexe; sem chave, EUA voltam para a Alpha Vantage");
}

/* ---------------------------------------------------------------- testes */

(async () => {
  const browser = await chromium.launch();
  try {
    // 1. Abre limpo, sem nenhum erro de script.
    {
      const { ctx, pg, erros } = await abrir(browser);
      const n = await pg.evaluate(() => S.portfolios.length);
      if (erros.length) falhou("abre sem dados salvos", erros.join("\n        "));
      else ok("abre sem dados salvos, sem erros de script (" + n + " carteiras de exemplo)");
      await ctx.close();
    }

    // 2. Dados no formato atual (e no de antes da fonte do preço) sobrevivem intactos.
    for (const [rotulo, estado] of [["formato atual", ESTADO_COM_API], ["formato sem a fonte do preço", ESTADO_ATUAL]]) {
      const { ctx, pg, erros } = await abrir(browser, estado);
      const vivo = await estadoVivo(pg);
      if (erros.length) falhou("abre com dados do " + rotulo, erros.join("\n        "));
      else if (!igual(vivo, estado)) {
        const p = diffAtivos(estado, vivo);
        falhou("dados do " + rotulo + " preservados", p.length ? p.join("; ") : "estado lido difere do salvo");
      } else ok("dados do " + rotulo + " lidos sem nenhuma alteração");
      await ctx.close();
    }

    // 3. Dados no formato antigo: migram sem perder nada e a migração é gravada.
    {
      const { ctx, pg, erros } = await abrir(browser, ESTADO_ANTIGO);
      const vivo = await estadoVivo(pg);
      const salvo = await lerSalvo(pg);
      const prob = diffAtivos(ESTADO_ANTIGO, vivo);
      if (vivo.portfolios[0].kind !== "consolidado") prob.push("Consolidado não ficou na primeira aba");
      if (!vivo.portfolios.some(p => p.kind === "classes")) prob.push("aba Classes não foi criada");
      if (vivo.setup !== 3) prob.push("setup ficou " + vivo.setup);
      if (!salvo || salvo.setup !== 3) prob.push("migração não foi gravada no aparelho");
      else prob.push(...diffAtivos(ESTADO_ANTIGO, salvo).map(x => "gravado: " + x));
      if (erros.length) prob.push(...erros);
      if (prob.length) falhou("migração do formato antigo", prob.join("\n        "));
      else ok("formato antigo migrado sem perder carteiras, ativos ou valores, e gravado");
      await ctx.close();
    }

    // 4. Backup: exportar e importar devolve exatamente o mesmo estado.
    {
      const { ctx, pg } = await abrir(browser, ESTADO_COM_API);
      const r = await pg.evaluate(() => {
        const antes = snapshot();
        const backup = JSON.parse(dadosParaBackup());
        const estado = backup && backup.estado ? backup.estado : backup;   // mesmo caminho do Importar
        S.portfolios = [];                                                   // simula aparelho novo
        const lido = applyRaw(estado);
        return { lido, igual: snapshot() === antes };
      });
      if (r.lido && r.igual) ok("backup exportado e importado de volta sem diferença");
      else falhou("ida e volta do backup", r.lido ? "estado importado difere do exportado" : "importação recusou o próprio backup");
      await ctx.close();
    }

    // 5. A conta do aporte, contra um cálculo independente, em 300 carteiras aleatórias.
    {
      const { ctx, pg } = await abrir(browser);
      const rnd = gerador(20261208);
      const problemas = [];
      let casos = 0;
      for (let i = 0; i < 300; i++) {
        const est = estadoAleatorio(rnd, i);
        for (const alvo of [est.portfolios[2], est.portfolios[1]]) {   // carteira de ativos e de classes
          const app = await pg.evaluate(([e, id]) => {
            applyRaw(JSON.parse(JSON.stringify(e)));
            S.activeId = id;
            const c = compute();
            return { contribution: c.contribution, rows: c.rows.map(r => ({ gap: r.gap, alloc: r.alloc })) };
          }, [est, alvo.id]);
          const esp = esperado(est, alvo);
          casos++;
          const tol = 1e-9 * Math.max(1, esp.aporte);
          const somaApp = app.rows.reduce((s, r) => s + r.alloc, 0);
          const nome = "caso " + i + " (" + alvo.kind + ")";
          if (Math.abs(somaApp - esp.aporte) > tol && esp.faltas.some(f => f > 0))
            problemas.push(nome + ": sugestões somam " + somaApp + ", aporte " + esp.aporte);
          app.rows.forEach((r, k) => {
            if (r.alloc < -tol) problemas.push(nome + ": sugestão negativa");
            if (r.alloc > r.gap + tol) problemas.push(nome + ": linha " + k + " recebe " + r.alloc + " e só falta " + r.gap);
            if (Math.abs(r.alloc - esp.sugestoes[k]) > tol) problemas.push(nome + ": linha " + k + " app " + r.alloc + " ≠ independente " + esp.sugestoes[k]);
          });
          if (problemas.length > 10) break;
        }
        if (problemas.length > 10) break;
      }
      if (problemas.length) falhou("conta do aporte", problemas.slice(0, 10).join("\n        "));
      else ok("conta do aporte confere com cálculo independente em " + casos + " casos (soma fecha, ninguém recebe além da falta)");

      // 6. Consolidado: soma tudo, ignora quantidade zero.
      const r = await pg.evaluate(e => {
        applyRaw(JSON.parse(JSON.stringify(e)));
        S.activeId = "cons";
        const c = compute();
        return { total: c.total, nomes: c.rows.map(x => x.a.name) };
      }, ESTADO_ATUAL);
      const tx = { BRL: 1, USD: ESTADO_ATUAL.rate, EUR: ESTADO_ATUAL.rateEUR, GBP: ESTADO_ATUAL.rateGBP };
      let total = 0; const nomes = [];
      ESTADO_ATUAL.portfolios.filter(p => p.kind === "assets").forEach(p => p.assets.forEach(a => {
        if (a.qty > 0) { total += a.qty * a.price * tx[a.cur]; nomes.push(a.name); }
      }));
      if (Math.abs(r.total - total) > 1e-6 || !igual(r.nomes, nomes))
        falhou("consolidado", "app " + r.total + " " + r.nomes + " / esperado " + total + " " + nomes);
      else ok("consolidado soma as carteiras e ignora quantidade zero");
      await ctx.close();
    }

    // 7. Código do ativo: renda fixa com nomes diferentes não se funde.
    {
      const { ctx, pg } = await abrir(browser);
      const casos = {
        "ITSA4 — Itaúsa": "ITSA4", "ITSA4": "ITSA4", "itsa4 itaúsa": "ITSA4",
        "AAPL — Apple": "AAPL", "BRK.B — Berkshire": "BRK.B", "VWCE — Vanguard": "VWCE",
        "XPTO3 Empresa nova": "XPTO3", "BTC": "BTC", "CDB": "CDB",
        "Tesouro IPCA+ 2035": null, "Tesouro Selic": null, "CDB Banco Inter": null,
        "CDB — Banco Inter": null, "LCI Itaú 2027": null, "Minha casa": null
      };
      const r = await pg.evaluate(cs => {
        const errados = Object.keys(cs).filter(n => tickerOf(n) !== cs[n]).map(n => n + " → " + tickerOf(n));
        applyRaw({ rate: 5, setup: 3, activeId: "c", portfolios: [
          { id: "c", kind: "consolidado", name: "Consolidado", assets: [] },
          { id: "rf", kind: "assets", name: "RF", assets: [
            { id: "1", name: "Tesouro IPCA+ 2035", target: .25, qty: 10, price: 2000 },
            { id: "2", name: "Tesouro Selic 2029", target: .25, qty: 5, price: 15000 },
            { id: "3", name: "CDB Banco Inter", target: .25, qty: 1, price: 5000 },
            { id: "4", name: "CDB Nubank", target: .25, qty: 1, price: 3000 } ] },
          { id: "ac", kind: "assets", name: "Ações", assets: [
            { id: "5", name: "ITSA4 — Itaúsa", target: .5, qty: 100, price: 10 },
            { id: "6", name: "Tesouro IPCA+ 2035", target: .5, qty: 1, price: 2000 } ] },
          { id: "ou", kind: "assets", name: "Outra", assets: [
            { id: "7", name: "ITSA4", target: 1, qty: 50, price: 10 } ] } ] });
        S.activeId = "c";
        const linhas = compute().rows.map(x => x.a.name + ":" + x.qty);
        return { errados, linhas };
      }, casos);
      const esperadas = ["Tesouro IPCA+ 2035:11", "Tesouro Selic 2029:5", "CDB Banco Inter:1", "CDB Nubank:1", "ITSA4 — Itaúsa:150"];
      if (r.errados.length) falhou("código do ativo", r.errados.join("; "));
      else if (!igual(r.linhas, esperadas)) falhou("consolidado com renda fixa", r.linhas.join(", ") + " / esperado " + esperadas.join(", "));
      else ok("renda fixa com nomes diferentes fica separada; mesmo código em carteiras diferentes se junta");
      await ctx.close();
    }

    // 8. Números no jeito brasileiro.
    {
      const { ctx, pg } = await abrir(browser);
      const casos = { "1.500": 1500, "1.500,25": 1500.25, "32,45": 32.45, "230.10": 230.1, "0.5": 0.5,
        "0.500": 0.5, "1,234.56": 1234.56, "1.234.567": 1234567, "10.000": 10000, "1.5": 1.5,
        " 2.000 ": 2000, "12": 12, "": 0, "abc": 0, "5,4": 5.4 };
      const errados = await pg.evaluate(cs => Object.keys(cs).filter(k => parseNum(k) !== cs[k])
        .map(k => '"' + k + '" → ' + parseNum(k) + " (esperado " + cs[k] + ")"), casos);
      const lista = await pg.evaluate(() => JSON.stringify(parseQuotes("ITUB4 1.032,45\nAAPL 230.10\nBOVA11;1.500")));
      if (errados.length) falhou("leitura de números", errados.join("; "));
      else if (lista !== JSON.stringify({ ITUB4: 1032.45, AAPL: 230.1, BOVA11: 1500 })) falhou("lista de preços colada", lista);
      else ok("números: 1.500 é mil e quinhentos, 32,45 tem centavos, 230.10 colado continua 230,1");
      await ctx.close();
    }

    // 9. Importação malformada não mexe em nada.
    {
      const { ctx, pg } = await abrir(browser, ESTADO_ATUAL);
      const r = await pg.evaluate(() => {
        const antes = snapshot();
        const aceitos = [
          applyRaw({ rate: 9.99, brapiToken: "", portfolios: [{ name: "ok" }, null] }),
          applyRaw("{ texto cortado"),
          applyRaw({ rate: 1, portfolios: [] })
        ];
        return { aceitos, igual: snapshot() === antes };
      });
      if (r.aceitos.some(Boolean)) falhou("importação malformada", "foi aceita: " + r.aceitos);
      else if (!r.igual) falhou("importação malformada", "foi recusada mas alterou o estado (dólar, token ou carteiras)");
      else ok("importação malformada é recusada sem alterar dólar, token ou carteiras");
      await ctx.close();
    }

    // 10. Dados ilegíveis no aparelho: cópia guardada antes de qualquer gravação.
    {
      const ILEGIVEL = '{"portfolios":[{"name":"Minha carteira","assets":[{"name":"ITSA4","qty":100'; // cortado
      const { ctx, pg, erros } = await abrir(browser);
      await pg.evaluate(s => { localStorage.clear(); localStorage.setItem("carteira_state", s); }, ILEGIVEL);
      await pg.reload(); await pg.waitForTimeout(500);
      await pg.evaluate(() => { S.rate = 4.44; save(); });            // força uma gravação por cima
      await pg.reload(); await pg.waitForTimeout(500);
      const r = await pg.evaluate(() => ({
        copia: localStorage.getItem("carteira_state_ilegivel"),
        chaves: Object.keys(localStorage).filter(k => k.indexOf("carteira_state_ilegivel") === 0).length,
        aviso: document.querySelector("#alerts").textContent
      }));
      const prob = [];
      if (r.copia !== ILEGIVEL) prob.push("cópia não confere com o original");
      if (r.chaves !== 1) prob.push(r.chaves + " cópias (esperado 1, sem duplicar a cada abertura)");
      if (!/não puderam ser lidos/.test(r.aviso)) prob.push("aviso não apareceu");
      prob.push(...erros);
      if (prob.length) falhou("dados ilegíveis", prob.join("; "));
      else ok("dados ilegíveis: cópia intacta guardada antes de gravar por cima, e aviso na tela");
      await ctx.close();
    }

    // 11. Lista de sugestões mostra a moeda certa.
    {
      const { ctx, pg } = await abrir(browser);
      const txt = await pg.evaluate(() => {
        const inp = document.createElement("input"); document.body.appendChild(inp);
        inp.value = "VWCE"; acShow(inp, () => {});
        const t = document.querySelector(".aclist").textContent; acClose(); inp.remove(); return t;
      });
      if (!/€/.test(txt) || /R\$/.test(txt)) falhou("moeda na lista de sugestões", txt);
      else ok("lista de sugestões mostra € para os ETFs da Xetra");
      await ctx.close();
    }

    // 12. Colunas: cada célula mostra o dado do seu cabeçalho, nas três abas,
    //     também depois de digitar (a atualização parcial usa a mesma ordem).
    {
      const { ctx, pg } = await abrir(browser, ESTADO_ATUAL);
      const prob = await pg.evaluate(() => {
        const p = [];
        const col = nome => [...document.querySelectorAll("#headrow th")].findIndex(th => th.textContent === nome);
        const txt = td => { const i = td.querySelector("input"); return i ? i.value : td.textContent; };
        const conferir = aba => {
          const c = compute(), ths = document.querySelectorAll("#headrow th").length;
          const real = col(c.consolidado ? "% da carteira" : "% real");
          if (real < 0) p.push(aba + ": coluna de % não encontrada");
          [...document.querySelectorAll("#tbody tr")].forEach((tr, i) => {
            if (tr.children.length !== ths) p.push(aba + ": linha " + i + " tem " + tr.children.length + " células e " + ths + " cabeçalhos");
            if (txt(tr.children[real]) !== fmtPct(c.rows[i].real)) p.push(aba + ": % real da linha " + i + " = " + txt(tr.children[real]));
            const iv = col("Valor " + SIMBOLO[c.disp]);
            if (txt(tr.children[iv]) !== fmtD(c, c.rows[i].value)) p.push(aba + ": valor da linha " + i + " = " + txt(tr.children[iv]));
            if (!c.consolidado) {
              const al = col("Alvo %");
              if (parseNum(txt(tr.children[al])) !== limpaNum(c.rows[i].a.target * 100)) p.push(aba + ": alvo da linha " + i);
              const sit = tr.children[col("Situação")];
              if (!sit || !sit.querySelector(".pill")) p.push(aba + ": situação fora do lugar na linha " + i);
            }
          });
          const tf = document.querySelector("#tfoot tr");
          if (!tf || tf.children.length !== ths) p.push(aba + ": total com " + (tf ? tf.children.length : 0) + " células");
          else if (tf.children[real].textContent !== "100,0%") p.push(aba + ": total do % real = " + tf.children[real].textContent);
        };
        for (const id of ["cons", "cls", "cart_br"]) { S.activeId = id; renderAll(); conferir(id); }
        // digitar uma quantidade atualiza as colunas certas sem redesenhar
        S.activeId = "cart_br"; renderAll();
        const qtd = document.querySelectorAll("#tbody tr")[0].children[col("Quantidade")].querySelector("input");
        qtd.value = "1.000"; qtd.dispatchEvent(new Event("input"));
        if (active().assets[0].qty !== 1000) p.push("digitar 1.000 na quantidade gravou " + active().assets[0].qty);
        conferir("cart_br depois de digitar");
        return p;
      });
      if (prob.length) falhou("colunas da tabela", prob.slice(0, 8).join("\n        "));
      else ok("colunas: cada célula embaixo do seu cabeçalho nas três abas");
      await ctx.close();
    }

    // 13. Toque no iPhone: segurar o nome abre o menu; arrastar, tocar e rolar seguem iguais.
    await testeToque(browser);

    // Olhinho: esconde valores e quantidades, mantém preço, câmbio e porcentagens.
    {
      const { ctx, pg, erros } = await abrir(browser, ESTADO_ATUAL);
      const prob = [];
      const ler = () => pg.evaluate(() => {
        const tds = [...document.querySelectorAll("#tbody td, #tfoot td, #sumTotal, #sumSub, #sumAfter")].map(t => {
          const c = t.cloneNode(true); c.querySelectorAll(".veuc").forEach(v => v.remove()); return c.textContent; });
        const qtd = document.querySelector("#tbody input.sigilo"), preco = [...document.querySelectorAll("#tbody input.num")].find(i => !i.classList.contains("sigilo") && !i.classList.contains("alvo"));
        // escondido = número invisível e "••••" fixo por cima (nunca um ponto por dígito)
        const sec = i => { const v = i.parentNode.querySelector(".veuc");
          return v && getComputedStyle(v).display !== "none" && v.textContent === "\u2022\u2022\u2022\u2022" &&
                 getComputedStyle(i).webkitTextFillColor === "rgba(0, 0, 0, 0)" ? "disc" : "visivel"; };
        return { dinheiro: tds.filter(t => /(R\$|U\$|€|£)\s*\d/.test(t)).length, veu: tds.filter(t => /\u2022/.test(t)).length,
          pct: tds.filter(t => /\d,\d%/.test(t)).length, qtd: qtd && sec(qtd), aporte: sec($("#contrib")),
          preco: preco && sec(preco), precoValor: preco && preco.value, dolar: $("#rate").value,
          classe: document.documentElement.classList.contains("oculto"), salvo: Object.keys(JSON.parse(snapshot())).join() };
      });
      const antes = await ler();
      await pg.click("#olho"); await pg.waitForTimeout(150);
      const oculto = await ler();
      await pg.reload(); await pg.waitForTimeout(900);
      const depois = await ler();
      await pg.click("#olho"); await pg.waitForTimeout(150);
      const volta = await ler();
      if (!(antes.dinheiro > 3 && !antes.veu)) prob.push("antes de ocultar: " + JSON.stringify(antes));
      if (oculto.dinheiro || oculto.veu < 3) prob.push("valor à vista com o olho fechado: " + JSON.stringify(oculto));
      if (oculto.pct < 3) prob.push("porcentagens sumiram: " + oculto.pct);
      if (oculto.qtd !== "disc" || oculto.aporte !== "disc") prob.push("quantidade/aporte não mascarados: " + oculto.qtd + "/" + oculto.aporte);
      if (oculto.preco === "disc" || oculto.precoValor !== antes.precoValor || oculto.dolar !== antes.dolar) prob.push("preço ou dólar foram escondidos");
      if (!depois.classe || depois.dinheiro) prob.push("preferência não ficou ao reabrir");
      if (volta.classe || volta.dinheiro !== antes.dinheiro || volta.qtd === "disc") prob.push("reabrir o olho não mostrou tudo de volta");
      if (oculto.salvo !== antes.salvo) prob.push("ocultar mexeu nos dados salvos: " + oculto.salvo);
      prob.push(...erros);
      if (prob.length) falhou("ocultar valores", prob.join("\n        "));
      else ok("olhinho: esconde valores, quantidades e aporte; preço, dólar e porcentagens à vista; lembra ao reabrir e não mexe nos dados");
      await ctx.close();
    }

    // 14. No iPhone, o Alvo % cabe na tela sem rolar para o lado, mesmo com nome longo.
    {
      const { devices } = require("playwright");
      const larguras = [];
      for (const d of ["iPhone 13", "iPhone 15 Pro Max", "iPhone SE (3rd gen)"]) {
        if (!devices[d]) continue;
        const ctx = await browser.newContext(devices[d]); const pg = await ctx.newPage();
        await pg.route(/^https?:/, r => r.abort());
        const longo = JSON.parse(JSON.stringify(ESTADO_ATUAL));
        longo.portfolios[2].assets[0].name = "SAUD3 — Bradsaúde (ex-Odontoprev) participações e outros";
        longo.portfolios[2].assets[1].name = "VECU";             // só o código: o nome vem da lista
        await pg.addInitScript(s => localStorage.setItem("carteira_state", s), JSON.stringify(longo));
        await pg.goto(URL_APP); await pg.waitForTimeout(500);
        larguras.push(await pg.evaluate(nome => {
          const box = document.querySelector(".tablebox").getBoundingClientRect();
          const th = [...document.querySelectorAll("#headrow th")].find(t => t.textContent === "Alvo %");
          selId = active().assets[0].id; paintSel();            // barra com a linha selecionada
          const tb = document.querySelector(".toolbar"), bt = $("#buscarprecos");
          // tudo medido antes de abrir a edição (que alarga a coluna do nome de propósito)
          const sobra = Math.round(box.right - th.getBoundingClientRect().right);
          const barra = tb.scrollWidth <= tb.clientWidth && bt.offsetHeight <= 40 && !bt.hidden;
          const moeda = Math.round(document.querySelector("#tbl select.moeda").getBoundingClientRect().width);
          // código em cima, nome inteiro embaixo; editar não muda a altura da linha
          const linha = i => document.querySelectorAll("#tbody tr")[i];
          const partes = i => [...linha(i).querySelectorAll(".namedisp span")].map(x => x.textContent);
          const sub = linha(1).querySelector(".sub");
          const pa = partes(0), pb = partes(1), pc = partes(2);
          const h0 = linha(1).getBoundingClientRect().height;
          editName(active().assets[1], linha(1).querySelector(".namedisp"));
          const h1 = linha(1).getBoundingClientRect().height;
          const nomes = { a: pa, b: pb, c: pc, tes: partesNome("Tesouro IPCA+ 2035"),
            inteiro: !!sub && sub.scrollHeight <= sub.clientHeight + 1, alturas: [Math.round(h0), Math.round(h1)] };
          return { nome, nomes, sobra, barra, moeda };
        }, d));
        await ctx.close();
      }
      const fora = larguras.filter(l => l.sobra < 0);
      const barra = larguras.filter(l => !l.barra);
      const moeda = larguras.filter(l => !(l.moeda > 0 && l.moeda <= 64));
      const nomeRuim = larguras.filter(l => { const n = l.nomes;
        return n.a.join("|") !== "SAUD3|Bradsaúde (ex-Odontoprev) participações e outros" ||
               n.b.join("|") !== "VECU|Vanguard EUR Corporate Bond Hedged" || n.c.join("|") !== "WEGE3|WEG" ||
               n.tes !== null || !n.inteiro || Math.abs(n.alturas[0] - n.alturas[1]) > 1; });
      if (!larguras.length) falhou("largura no iPhone", "nenhum aparelho de teste disponível");
      else if (fora.length) falhou("largura no iPhone", fora.map(l => l.nome + ": falta " + (-l.sobra) + " px").join("; "));
      else if (barra.length) falhou("barra da tabela no iPhone", "quebra ou transborda em " + barra.map(l => l.nome).join(", "));
      else if (moeda.length) falhou("caixa da moeda no iPhone", moeda.map(l => l.nome + ": " + l.moeda + " px").join("; "));
      else if (nomeRuim.length) falhou("código e nome no iPhone", nomeRuim.map(l => l.nome + ": " + JSON.stringify(l.nomes)).join("; "));
      else ok("no iPhone (" + larguras.map(l => l.nome).join(", ") + "), o Alvo % cabe sem rolar, mesmo com nome longo, e a barra com ↻ Preços não quebra; " +
              "código em cima e nome inteiro embaixo (da lista, se só o código), e editar não muda a altura da linha");
    }

    // 15. Service worker: sem internet, não devolve cotação antiga como nova.
    await testeServiceWorker(browser);
    await testeSWRedirecionado(browser);

    // 16. Cotações da B3: só no botão; plano gratuito, resposta parcial e token recusado.
    for (const plano of ["gratis", "parcial", "token"]) await testeCotacoes(browser, plano);
    await testeFinnhub(browser);

    // 17. Telas de leitura: "Comprar este mês", roscas, distância do alvo, campos
    //     formatados e o aviso flutuante com Desfazer.
    {
      const { ctx, pg, erros } = await abrir(browser, ESTADO_ATUAL);
      const r = await pg.evaluate(() => {
        const out = {};
        const lerCompras = () => {
          const box = $("#compras");
          return { oculto: box.hidden, titulo: (box.querySelector("h2") || {}).textContent,
            valores: [...box.querySelectorAll("li .cv")].map(e => parseNum(e.textContent.replace(/[^\d.,-]/g, ""))),
            nomes: [...box.querySelectorAll("li .cn")].map(e => e.textContent) };
        };
        // Ações BR: aporte 1500,50 — lista fecha no aporte, em ordem decrescente, sem quem não recebe
        const c = compute();
        out.br = lerCompras();
        out.brEsperado = c.rows.filter(r => r.alloc > 0.005).length;
        out.brSoma = Math.round(out.br.valores.reduce((s, v) => s + v, 0) * 100);
        out.brOrdem = out.br.valores.every((v, i, a) => !i || a[i - 1] >= v);
        // distância do alvo: ordem crescente de desvio; linha sem alvo e sem posição fica de fora
        active().assets.push({ id: "vazio", name: "VAZIO3", target: 0, qty: 0, price: 5, cur: "BRL" });
        refresh();
        const nomesDev = [...document.querySelectorAll("#dev .devrow .nm")].map(e => e.textContent);
        const cc = compute();
        const esperadoDev = cc.rows.filter(r => r.a.target > 0 || r.value > 0)
          .sort((x, y) => x.dev - y.dev).map(r => r.a.name);
        out.dev = JSON.stringify(nomesDev) === JSON.stringify(esperadoDev) && !nomesDev.includes("VAZIO3");
        active().assets.pop(); refresh();
        // legenda com o código como foi escrito e centro da rosca em HTML
        out.legenda = [...document.querySelectorAll("#donut-target .legend .ln")].map(e => e.textContent);
        out.centro = [...document.querySelectorAll("#donut-target .dcentro span")].map(e => e.textContent);
        out.textoSvg = document.querySelectorAll("#charts svg text").length;
        // aporte zero esconde a lista
        active().contribution = 0; refresh(); out.zero = lerCompras().oculto;
        active().contribution = 1500.5; refresh();
        // classes: outro título; consolidado: sem lista
        S.activeId = "cls"; renderAll(); out.cls = lerCompras();
        S.activeId = "cons"; renderAll(); out.cons = lerCompras().oculto;
        S.activeId = "cart_br"; renderAll();
        // campos: formatados com milhar e lidos de volta iguais
        out.campos = [1500.5, 1500, 5.7355, 0.5, 1234567.89, 0.00012345].every(v => parseNum(fmtCampo(v)) === v);
        out.contrib = $("#contrib").value;
        return out;
      });
      // digitar "6,5" no euro: antes o app regravava o campo a cada tecla e a vírgula sumia
      await pg.evaluate(() => { $("#fieldEUR").hidden = false; });
      await pg.fill("#rateEUR", ""); await pg.type("#rateEUR", "6,5");
      const eur = await pg.evaluate(() => ({ v: $("#rateEUR").value, s: S.rateEUR }));
      // aviso flutuante: aparece com Desfazer, e o Desfazer dele devolve a linha
      const t = await pg.evaluate(async () => {
        document.activeElement.blur();
        const antes = active().assets.length;
        selId = active().assets[0].id;
        rowMenuItems().find(i => /^Excluir/.test(i.label)).fn();
        const on = $("#toast").classList.contains("on");
        const btn = $("#toast button");
        const depois = active().assets.length;
        if (btn) btn.click();
        return { on, botao: btn && btn.textContent, antes, depois, voltou: active().assets.length };
      });
      const prob = [];
      if (r.br.oculto || r.br.titulo !== "Comprar este mês") prob.push("lista de compras não apareceu: " + JSON.stringify(r.br));
      if (r.br.valores.length !== r.brEsperado) prob.push("lista de compras com itens a mais ou a menos");
      if (Math.abs(r.brSoma - 150050) > 1) prob.push("lista de compras soma " + r.brSoma / 100 + ", aporte 1500,50");
      if (!r.brOrdem) prob.push("lista de compras fora de ordem");
      if (!r.zero) prob.push("lista de compras aparece com aporte zero");
      if (r.cls.oculto || r.cls.titulo !== "Dividir o aporte") prob.push("aba de classes sem 'Dividir o aporte'");
      if (!r.cons) prob.push("consolidado mostra lista de compras");
      if (!r.dev) prob.push("distância do alvo fora de ordem ou com linha vazia");
      // alvos 35%, 40%, 25%: por tamanho sairia KLBN11 primeiro; a legenda segue a ordem da tabela
      if (r.legenda.join() !== "ITSA4,KLBN11,WEGE3") prob.push("legenda fora da ordem da tabela ou sem o código curto: " + r.legenda);
      if (r.centro[0] !== "Alvo" || !/3 ativos/.test(r.centro[1])) prob.push("centro da rosca: " + r.centro);
      if (r.textoSvg) prob.push("texto dentro do SVG da rosca (encolhe no celular)");
      if (!r.campos) prob.push("campo formatado não volta ao mesmo número");
      if (r.contrib !== "1.500,5") prob.push("aporte exibido como " + r.contrib);
      if (eur.s !== 6.5 || eur.v !== "6,5") prob.push("euro digitado virou " + JSON.stringify(eur));
      if (!t.on || t.botao !== "Desfazer" || t.depois !== t.antes - 1 || t.voltou !== t.antes)
        prob.push("aviso com Desfazer: " + JSON.stringify(t));
      prob.push(...erros);
      if (prob.length) falhou("telas de leitura", prob.join("\n        "));
      else ok("comprar este mês fecha no aporte e em ordem; roscas na ordem da tabela, com centro e código; distância ordenada; " +
              "campos com milhar; euro aceita vírgula; aviso flutuante desfaz");
      await ctx.close();
    }
  } catch (e) {
    falhou("execução dos testes", e && e.stack || String(e));
  } finally {
    await browser.close();
  }
  process.exit(falhas ? 1 : 0);
})();
