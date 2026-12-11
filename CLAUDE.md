# Carteira — Rebalanceador

App de página única para acompanhar carteiras de investimento e dividir o aporte
mensal entre os ativos mais distantes da posição-alvo. Interface em português do
Brasil. Público: um investidor pessoa física, buy and hold, no celular.

## Arquitetura

Tudo vive em `index.html`: markup, CSS e JavaScript, sem build e sem dependências.
Isso é intencional — o app precisa rodar em dois lugares com comportamentos
diferentes, e um arquivo único é o que torna isso possível.

| Arquivo | Papel |
|---|---|
| `index.html` | O app inteiro |
| `manifest.json`, `sw.js`, `icon-*.png` | PWA: instalar na tela de início e abrir offline |
| `tools/tickers.py`, `tools/avenue.py` | Geram a lista de ativos e a gravam no app |
| `tools/verificar.py`, `tools/teste_navegador.js` | Checagem obrigatória antes de publicar |
| `tools/icones.py` | Regenera os ícones do PWA |
| `wrangler.jsonc`, `.assetsignore` | Publicação na Cloudflare (Workers só com arquivos estáticos, atrás do Cloudflare Access). O `.assetsignore` deixa fora do site tudo que não é do app (ferramentas, CLAUDE.md, `.git`); arquivo novo do app que precise ir ao ar não pode estar nele |

### Dois ambientes, um arquivo

O mesmo `index.html` roda em dois lugares e **se comporta diferente de propósito**:

1. **Cloudflare** (Workers só com arquivos estáticos, publicado a partir do `main`
   deste repositório) — página web comum, **atrás de login** (Cloudflare Access,
   política "Conta Cloudflare": só o usuário entra). Tem rede: busca cotações
   sozinha. Guarda dados em `localStorage`. Até 12/2026 era o GitHub Pages; o
   usuário quis o site e o código privados. Repositório privado.
2. **Artifact da Claude** — sandbox que **bloqueia toda requisição de rede**
   (`fetch`, XHR, WebSocket). Sem cotações automáticas. Guarda dados na conta do
   usuário, via `claude.use("db")`.

A detecção é `hospedadoForaDoArtifact()`, que testa a ausência de `window.claude`.
Nunca remova esse par de caminhos: quebra um dos dois ambientes.

## Dados

Estado em `S`, serializado por `snapshot()` e lido por `applyRaw()`.

- `S.portfolios[]` — cada carteira tem `kind`: `"assets"`, `"classes"` ou
  `"consolidado"`.
  - `assets`: ativos de verdade, editáveis.
  - `classes`: cada linha aponta para outra carteira; o valor é o total dela.
  - `consolidado`: só leitura, soma os ativos de todas as carteiras de ativos.
    É sempre a primeira aba. Ignora ativos com quantidade zero (existem só para
    definir alvo).
- `S.rate`, `S.rateEUR`, `S.rateGBP` — cotações das moedas. BRL é sempre 1.
- `S.brapiToken` — token da API de cotações. **Nunca commitar.** Fica só no
  `localStorage` do aparelho e vai na requisição por cabeçalho, nunca na URL.
- `S.setup` — versão da migração. `migrate()` só roda se for menor que o esperado.
- `a.api` (opcional, no ativo) — fonte do preço (`"brapi"`); ausente = digitado à
  mão. `S.apiEm` (opcional) — quando cada fonte respondeu por último. Os dois só
  entram no `snapshot()` quando existem, então dados sem eles voltam idênticos.
  Fontes válidas ficam em `APIS`; valor desconhecido é descartado na leitura.

**Regra inviolável:** os dados do usuário vivem no aparelho dele. Qualquer mudança
no formato precisa de migração em `applyRaw()`/`migrate()` que preserve o que já
existe. Nunca presuma que o estado salvo tem o formato atual.

Há exportar/importar JSON no menu ⋯ — é o único caminho de backup e de troca de
aparelho. Mantenha funcionando.

## Cálculo (o núcleo)

Tudo é convertido para reais antes de qualquer conta; só a exibição usa a moeda
escolhida por carteira (`p.cur`).

A distribuição do aporte: soma a carteira ao aporte, calcula quanto cada ativo
deveria valer nesse novo total, mede o quanto falta em cada um, e reparte o aporte
proporcionalmente a essas faltas. Só compras, nunca vendas.

Propriedade matemática que serve de teste: a soma das faltas é sempre maior ou
igual ao aporte, então **nenhum ativo recebe mais do que precisa** e a soma das
sugestões fecha exatamente no valor aportado. Se uma mudança quebrar isso, está
errada.

## Decisões que parecem bugs mas não são

Cada uma nasceu de um problema real. Não "conserte" sem entender.

- **Seleção no `pointerup`, não no `click`.** `preventDefault()` no `pointerdown`
  cancela o `click` no toque. Vale para a lista de autocomplete e os botões ✓/✕,
  que precisam do `preventDefault` para não tirar o foco do campo. Há guarda de
  10 px para distinguir toque de rolagem. Os itens de menu usam `click` e
  funcionam porque nada chama `preventDefault` no `pointerdown` deles — se um dia
  chamar, passe-os para `pointerup` também.
- **Nada muda de tamanho entre tocar e soltar.** A barra de seleção de linha usa
  `visibility`, não `display`, e a barra de ferramentas não quebra linha. Quando
  algo aparecia ali, o conteúdo descia e o dedo abria a linha errada.
- **Campo do nome é um `div` que vira `input` ao tocar.** `input` sempre visível
  dispara a seleção de texto nativa no toque longo, o que impedia arrastar.
- **Lista de sugestões em coordenadas do documento, não `position: fixed`.** Com o
  teclado aberto no iOS, a área visível não coincide com a janela e elementos
  fixos ficam deslocados.
- **Campos com 16 px em telas de toque.** Abaixo disso o Safari dá zoom ao focar.
- **Caixa da moeda estreita, com "U$"** (`select.moeda`, 60 px no toque): a seta
  nativa do iOS foi trocada por uma setinha desenhada. Pedido do usuário: a caixa
  era bem mais larga do que precisava. **Dólar é "U$" em todo o app** (`MOEDAS`,
  `SIMBOLO`, `fmtUSD`), nas caixas e nos valores: também pedido dele.
- **`limpaNum()` na exibição de números.** 0,07 × 100 dá 7.000000000000001.
- **Durante o arraste, move-se o nó no DOM; não se redesenha a lista.** Recriar os
  elementos cancela o toque no meio do gesto.
- **Segurar o nome faz duas coisas**, como na tela de início do iPhone: depois de
  380 ms parado, se o dedo se move, arrasta; se solta sem mover, abre o menu da
  linha (excluir, duplicar, mover) junto dela. Gesto cancelado pelo sistema
  (`pointercancel`, quando o iOS decide rolar) nunca abre o menu. Toque rápido
  continua abrindo a edição.
- **Ordem das colunas num lugar só: `colunas(c)`.** Cabeçalho, linhas, totais e a
  atualização parcial (`refresh`) seguem essa lista; nunca use índices fixos de
  coluna.
- **No celular, o nome tem teto de largura** (`max-width` na caixa interna, porque
  a célula de tabela não fica menor que o texto): sem ele, um nome longo alargava a
  coluna e empurrava o Alvo % para fora da tela. Num iPhone de 390 pt (o do
  usuário é um 16e) o nome tem ~252 px e a caixa do alvo 58 px (classe `alvo`,
  sem o mínimo de 76 px dos outros números), com o alvo encostado na borda.
  Ao editar, o nome abre largo.
- **Código em cima, nome inteiro embaixo** (`partesNome()`/`preencherNome()`, classe
  `nomeduplo`): o código em negrito e, embaixo, o nome em 13 px cinza, quebrando em
  até duas linhas. Só o código digitado ("CSPX") busca o nome na lista; sem código
  (Tesouro, CDB) fica numa linha só. Vale também no Consolidado. Pedido do usuário:
  só com o código ele não sabia que ETF era cada um. Recusadas: nome que desliza
  para o lado (briga com a rolagem da tabela e com segurar para arrastar), código
  em etiqueta colorida (azul/verde/violeta já indicam a fonte do preço) e cortar com
  "…" (dos 266 ETFs irlandeses, 118 passam de uma linha, e o corte levava "Acc",
  "Hedged"). Ao editar, a linha mantém a altura (`minHeight` no campo).
- **Durante o arraste a página não rola** (`semRolar`, `touchmove` não passivo só
  enquanto há arraste). Com as linhas mais altas, um primeiro movimento longo do
  dedo virava rolagem e o sistema cancelava o gesto.
- **Olhinho (`#olho`) esconde o que revela quanto o usuário tem**: valores (via
  `fmtD`, `fmtSec`, `fmtCompacto`), quantidades, quantidade a comprar e o aporte.
  Preço, câmbio e porcentagens ficam à vista (pedido do usuário). Campos de
  quantidade e aporte passam por `veuNoCampo()`: um "••••" fixo por cima do
  número, que fica transparente, até o campo receber o foco. Não use
  `-webkit-text-security`: ele põe um ponto por dígito e entrega o tamanho do valor
  (o usuário notou; bancos e corretoras usam máscara de tamanho fixo).
  A escolha é preferência do aparelho (`localStorage` "cart_oculto", como o tema),
  **fora do `snapshot()`**: não muda o formato dos dados nem o backup.
- **`alert`, `confirm` e `prompt` não funcionam** dentro do artifact. Diálogos são
  construídos na página. Excluir linha ou carteira é imediato, com *Desfazer* na
  linha de status; o que não tem desfazer (apagar a cópia de dados ilegíveis) usa
  confirmação em dois toques.
- **O código do ativo só é código quando parece um** (`tickerOf()`). Nome que é
  só o código, "CÓDIGO — nome", código da lista ou padrão da B3. Palavras
  genéricas de renda fixa (Tesouro, CDB, LCI...) nunca, senão "Tesouro IPCA+ 2035"
  e "Tesouro Selic 2029" se fundem no consolidado e na lista de preços colada.
- **Números no jeito brasileiro** (`parseNum()`): "1.500" é 1500. Sem vírgula, o
  ponto só é decimal se não formar grupos de milhar ("230.10", "0.500"); com ponto
  e vírgula, o último separador é o decimal ("1,234.56").
- **`applyRaw()` só troca o estado depois de ler tudo.** Importação malformada é
  recusada sem mudar nada.
- **Dados ilegíveis no aparelho viram cópia** em `carteira_state_ilegivel` antes de
  qualquer gravação; se a cópia não couber, o app para de gravar no `localStorage`.
- **O service worker só cuida de arquivos do próprio app.** Pedidos às APIs de
  cotação passam direto: guardá-los fazia o app, sem internet, receber cotação
  velha como nova. O registro também vale em `localhost`, para os testes. Só guarda
  resposta boa do próprio site (`resp.ok`, tipo `basic`): com login na frente
  (Cloudflare Access), o login vencido responde com redirecionamento, e guardá-lo
  apagava a cópia do app, que deixava de abrir sem internet. Pelo mesmo motivo o
  manifesto é pedido com `crossorigin="use-credentials"`.
  Na Cloudflare, `/index.html` responde 307 para `/`, e o navegador recusa abrir
  página com resposta redirecionada: o ícone da tela de início (que abre
  `index.html`) não abria sem internet. O service worker guarda uma cópia limpa
  (`limpa()`) nos dois endereços (`guarda()`). Desligar o redirecionamento
  (`html_handling: "none"`) não serve: `/` passa a dar 404 e a instalação falha.
- **Preço sempre editável, mesmo com cotação da brapi.** Antes travava com ponto
  verde; com a busca só no botão, travar atrapalhava. A busca entra no *Desfazer*.
- **Preço de fonte automática = só o contorno colorido** (verde para a brapi; a
  Alpha Vantage é azul, `--s1`; Finnhub, violeta, `--s16`: o `--s4` parecia rosa no escuro). Uma legenda no fim da tabela
  (`#legapi`) diz a fonte e a hora. Uma versão com data embaixo de cada preço foi
  recusada pelo usuário: poluía e fazia a caixa subir. Digitar o preço, colar
  lista, trocar o nome ou a moeda tiram o contorno; ativo pedido que não voltou
  na busca também perde, para todos os verdes terem a hora da legenda.
- **Campos numéricos são regravados só sem foco** (`preencherCampo()`), e
  formatados no jeito brasileiro ao sair (`fmtCampo()`, "1.500,5"). Regravar a cada
  tecla engolia a vírgula do euro e da libra.
- **Aviso flutuante (`#toast`) só recebe toque no botão.** O resto deixa o toque
  passar: cobrindo o pé da tela, ele impedia abrir a linha que estava embaixo. Não
  aparece com o teclado aberto, nem na busca automática de cotações ao abrir; o
  rodapé da página recebe a mensagem sempre. No tema escuro ele (e a etiqueta das
  roscas, `.tip`) é cinza médio (`--float-bg`), não branco: o branco ofuscava no
  escuro. No claro continua invertido (escuro). Pedido do usuário.

## Gráficos

- Ativo com **0,8% ou mais** do total ganha fatia própria. O que fica abaixo é
  agrupado **por categoria** ("Outros · FIIs"), não num "Outros" único.
- Paleta de 20 cores em `--s1`..`--s20`, em **ordem de preferência**: cada cor é a
  mais distante possível de todas as anteriores. Com 3 ativos saem azul, vermelho
  e verde. A ordem foi calculada em OKLab; não reordene no olho.
- O usuário dispensou explicitamente a separação para daltonismo. Priorize
  distinção em visão normal.
- O gráfico de distância do alvo é **HTML, não SVG**: um SVG com texto encolhe
  junto no celular e fica ilegível. Pelo mesmo motivo, o centro das roscas é um
  `div` por cima do SVG. O gráfico de distância vai do mais abaixo do alvo ao mais
  acima e omite linhas sem alvo e sem posição.
- Legenda das roscas usa o código como o usuário escreveu (`rotuloCurto()`); o nome
  inteiro fica no `title`. No celular as duas roscas ficam lado a lado.
- Fatias e legenda das roscas seguem **a ordem da tabela** (a que o usuário
  arrastou), não o tamanho; os grupos "Outros" vão no fim. Pedido do usuário.
- **"Comprar este mês" (`#compras`)** repete a conta da tabela (`r.alloc`), só com
  quem recebe algo, do maior valor ao menor. Na aba de classes vira "Dividir o
  aporte"; no consolidado e com aporte zero some.

## Lista de ativos

~690 entradas embutidas no app, geradas por `tools/tickers.py` (que importa
`tools/avenue.py`). Cada entrada tem código, nome, moeda, categoria detalhada,
código antigo e categoria grossa.

Para regenerar: `python3 tools/tickers.py` troca o bloco `const TICKERS=[...]`
dentro do `index.html` (com `--arquivo`, só gera `tools/tickers.js`). Avisa
códigos repetidos e recusa mexer se não achar o bloco exatamente uma vez.

Cuidados:
- Tickers da B3 mudam. Já corrigimos doze (TRPL4→ISAE4, CCRO3→MOTV3,
  ELET3→AXIA3, NTCO3→NATU3, EMBR3→EMBJ3, entre outros). O campo de código antigo
  faz a busca encontrar os dois.
- Os UCITS vieram da lista oficial da Avenue, negociados em Londres e liquidados
  em dólar. Códigos da Xetra, em euro, estão à parte.
- **Pesquise antes de afirmar** qualquer ticker ou cobertura. Memória desatualiza.
- O campo é texto livre: a lista sugere, nunca obriga.

## Cotações automáticas

Só fora do artifact. Moedas: AwesomeAPI, sem chave, buscadas sozinhas ao abrir.
Ativos da B3: brapi.dev, com a chave de API do usuário (o app chama de "chave de
API", como o painel da brapi; no código é `S.brapiToken`), cerca de 15 minutos de
atraso. **Só quando o usuário toca em ↻ Preços** (`#buscarprecos`), nunca ao abrir:
o plano gratuito tem cota mensal. Exterior: Finnhub para os EUA e Alpha Vantage para Londres e Xetra (abaixo).

O plano gratuito aceita **1 ativo por consulta**; os pagos, lotes. `buscarB3()`
tenta o lote e, se ele for recusado ou vier incompleto, pede o resto um por vez e
lembra disso até fechar o app (`brapiUmPorVez`). Chave recusada (401) gera aviso
próprio e não mexe em nenhum preço. A data dos preços (`quandoPrecos()`) fica no
resumo do topo, junto do total: na barra da tabela não cabia no iPhone SE.

**EUA: Finnhub** (`S.fhKey`, opcional, guardada como as outras; só entra no
`snapshot()` se existir). Cobre o que a lista marca como ETFs EUA, Stocks e REITs
(`EUA_CATS`), só com a moeda da linha em dólar (`simboloFH()`). Chave no cabeçalho
`X-Finnhub-Token`, nunca no endereço. Grátis: 60 consultas por minuto, só bolsa dos
EUA (VWRA.L voltou 403). Testado no iPhone do usuário (09/12/2026): VOO, AAPL e O
vieram certos com a chave no cabeçalho. O app pede um por vez, no máximo 55 por
minuto; `c=0` é código desconhecido ("Sem retorno para"); 401 é chave recusada (aviso,
nenhum preço mexido); 429 espera 3 s, tenta uma vez e depois avisa. Contorno roxo
(`--s16`); legenda "preço do Finnhub" (`de:"do"` em `APIS`). Pedido antes da Alpha
Vantage. **Sem chave do Finnhub, os EUA voltam para a Alpha Vantage**, como antes,
e o aviso sugere a chave.

**Exterior: Alpha Vantage** (`S.avKey`, opcional, guardada como a da brapi; só
entra no `snapshot()` se existir). Cobre o que a lista marca como ETFs irlandeses
(Londres `.LON` em dólar; Xetra `.DEX` em euro) — e, só sem chave do Finnhub, ETFs
EUA, Stocks e REITs — sempre com a moeda da linha igual à da bolsa (`simboloAV()`),
senão o preço viria em outra moeda. Testado no iPhone do usuário (09/12/2026): o Safari consulta direto e
VWRA.LON veio certo. Limites do grátis, vistos na resposta dela: 1 consulta por
segundo e 25 por dia. Por isso: uma consulta por ativo com 1,1 s entre elas, do
maior valor investido ao menor, e "cota diária acabou antes de: …" quando
esgota. O que já veio hoje pela Alpha Vantage não é pedido de novo (`avJaHoje()`);
quem ficou sem cota perde o contorno azul. Código da B3 nunca vai para ela (a
categoria da lista decide a fonte). Com o Finnhub cuidando dos EUA, a cota
diária fica para os irlandeses, mesmo com stock picking. A chave **vai no endereço** da consulta: é o único jeito que a Alpha
Vantage aceita (a da brapi continua no cabeçalho). Contorno azul (`--s1`).
`teste-alphavantage.html` e `teste-finnhub.html` são as páginas de diagnóstico
(chave digitada, não guardada).

Toda falha cai para o modo manual com o último preço conhecido, e diz no rodapé o
que ficou sem retorno.

## Antes de publicar

Rode `python3 tools/verificar.py`. Só publique com "Tudo certo" (código 0);
"INCOMPLETO" (código 2) não é aprovação. Ele faz, nesta ordem:

- Sintaxe do script (`node --check` no JS extraído).
- Todo `id` usado no script existe no HTML.
- No Chromium, com a rede bloqueada: abre sem erro de script; dados salvos no
  formato atual são lidos sem alteração; formato antigo migra sem perder nada e
  a migração é gravada; backup exportado e importado volta igual; a divisão do
  aporte confere com um cálculo independente em 600 casos; o consolidado soma
  certo e ignora quantidade zero; renda fixa não se funde; números no jeito
  brasileiro; importação malformada não altera nada; dados ilegíveis viram cópia;
  colunas alinhadas aos cabeçalhos nas três abas; gestos de toque num iPhone
  emulado (segurar e soltar abre o menu; arrastar, tocar e rolar seguem iguais);
  o Alvo % cabe sem rolar em três tamanhos de iPhone, mesmo com nome longo, com
  código em cima e nome inteiro embaixo, e a linha não muda de altura ao editar; o
  olhinho esconde valores e mantém preço e porcentagens; e, servido em
  localhost, o service worker não entrega cotação velha sem internet, e abre sem
  internet mesmo com `/index.html` redirecionado para `/` (como na Cloudflare); a lista de
  compras fecha no aporte, roscas e distância do alvo no formato certo, campos
  com milhar, euro aceita vírgula e o aviso flutuante desfaz; cotações da B3 só no
  botão, chave no cabeçalho, um por vez quando o plano recusa lote (brapi
  simulada), Alpha Vantage simulada (1 por segundo, chave só no endereço dela,
  contorno azul, cota esgotada), Finnhub simulado (chave só no cabeçalho, contorno
  roxo, EUA fora da Alpha Vantage, chave recusada, sem chave volta para a Alpha
  Vantage), contorno verde e legenda da fonte, e a barra com ↻ Preços não
  quebra linha no iPhone.

Ao mudar o formato dos dados, acrescente o formato anterior como caso em
`tools/teste_navegador.js` antes de mexer em `applyRaw()`/`migrate()`.

Além disso:
- Ao corrigir um bug, procurar o mesmo padrão no resto do código. O erro do
  `preventDefault` no toque apareceu em três lugares diferentes.
- Publicar é enviar ao `main`: a Cloudflare (Workers Builds) publica sozinha. O site
  está atrás de login e a rede da sessão não o alcança, então a conferência depois
  de publicar é pelo GitHub: `gh api repos/{dono}/{repo}/commits/{sha}/check-runs`
  tem de mostrar "Workers Builds: carteira-rebalanceador" com `success`. Cada envio
  a outro ramo gera um endereço de prévia, também atrás do login, para o usuário
  ver a mudança no iPhone antes de aprovar.
- O service worker busca a rede primeiro, então a versão nova entra na abertura
  seguinte.

## Tom das respostas ao usuário

Português do Brasil, direto, sem jargão desnecessário. Ele entende explicações
técnicas quando elas justificam uma decisão — e cobra honestidade quando algo não
funciona. Diga o que não deu certo e por quê, em vez de prometer.
