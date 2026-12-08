# -*- coding: utf-8 -*-
"""Gera os ícones do app (rosca de setores, no espírito do gráfico).

Substitui o antigo build_pwa.py, que montava a pasta de publicação do zero:
sobrescrevia README, sw.js e manifest.json e mexia no <head> do index.html.
Isso serviu para a primeira montagem; hoje esses arquivos vivem e evoluem no
próprio repositório, então só a parte dos ícones continua útil.

Uso:
    python3 tools/icones.py                 grava os PNGs na raiz do projeto
    python3 tools/icones.py --saida PASTA   grava em outra pasta (para comparar)

Precisa do Pillow (pip install pillow).
"""
import os, sys
from PIL import Image, ImageDraw

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def icone(tamanho, margem_rel=0.0):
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


ICONES = [
    ("icon-192.png", 192, 0.0),
    ("icon-512.png", 512, 0.0),
    ("icon-512-maskable.png", 512, 0.07),   # margem extra: o Android recorta
    ("apple-touch-icon.png", 180, 0.0),
]

if __name__ == "__main__":
    args = sys.argv[1:]
    saida = args[args.index("--saida") + 1] if "--saida" in args else RAIZ
    os.makedirs(saida, exist_ok=True)
    for nome, tam, margem in ICONES:
        caminho = os.path.join(saida, nome)
        icone(tam, margem).save(caminho)
        print("  %-24s %6d bytes" % (nome, os.path.getsize(caminho)))
