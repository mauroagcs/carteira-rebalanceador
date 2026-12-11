# Carteira — Rebalanceador

App de página única para acompanhar carteiras de investimento e dividir o aporte
do mês entre os ativos mais distantes da posição-alvo.

## Publicar

O app é publicado na Cloudflare (Workers, só arquivos estáticos), atrás de login
(Cloudflare Access). A Cloudflare está ligada a este repositório e publica sozinha
a cada envio ao `main`; outros ramos geram endereços de prévia. A configuração está
em `wrangler.jsonc`, e o `.assetsignore` deixa fora do site o que não é do app.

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

Envie a mudança ao `main` (depois de `python3 tools/verificar.py` dar "Tudo certo").
O service worker busca a rede primeiro, então a versão nova chega na abertura
seguinte.

## Arquivos

| Arquivo | Para que serve |
|---|---|
| `index.html` | O app inteiro: interface, cálculos, lista de ativos |
| `manifest.json` | Nome, cores e ícones ao instalar na tela de início |
| `sw.js` | Service worker: faz abrir offline |
| `icon-*.png`, `apple-touch-icon.png` | Ícones |
| `tools/` | Scripts de manutenção: lista de ativos, ícones e a checagem antes de publicar (`python3 tools/verificar.py`) |

Ferramenta de organização pessoal. Não é recomendação de investimento.
