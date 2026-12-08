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
  const servidor = http.createServer((req, res) => {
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
    if (prob.length) falhou("service worker sem internet", prob.join("\n        "));
    else ok("sem internet: abre pelo cache, mantém o dólar digitado e avisa que ficou sem conexão");
  } finally {
    await ctx.close();
    servidor.close();
  }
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

    // 2. Dados no formato atual sobrevivem à abertura intactos.
    {
      const { ctx, pg, erros } = await abrir(browser, ESTADO_ATUAL);
      const vivo = await estadoVivo(pg);
      const esperadoVivo = Object.assign({}, ESTADO_ATUAL);
      if (erros.length) falhou("abre com dados do formato atual", erros.join("\n        "));
      else if (!igual(vivo, esperadoVivo)) {
        const p = diffAtivos(ESTADO_ATUAL, vivo);
        falhou("dados do formato atual preservados", p.length ? p.join("; ") : "estado lido difere do salvo");
      } else ok("dados do formato atual lidos sem nenhuma alteração");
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
      const { ctx, pg } = await abrir(browser, ESTADO_ATUAL);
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

    // 12. Service worker: sem internet, não devolve cotação antiga como nova.
    await testeServiceWorker(browser);
  } catch (e) {
    falhou("execução dos testes", e && e.stack || String(e));
  } finally {
    await browser.close();
  }
  process.exit(falhas ? 1 : 0);
})();
