# -*- coding: utf-8 -*-
"""Checagem antes de publicar. Rode sempre antes de mandar o index.html para o main:

    python3 tools/verificar.py              verifica o index.html do projeto
    python3 tools/verificar.py outro.html   verifica outro arquivo

1. Sintaxe do JavaScript (node --check em cada <script> embutido).
2. Todo id usado no script existe no HTML (e nenhum id aparece duas vezes).
3. Testes num navegador de verdade (tools/teste_navegador.js): abre sem erros,
   preserva os dados salvos (formato atual e antigo), backup vai e volta igual,
   e a conta do aporte bate com um cálculo independente.

Resultado: código 0 = pode publicar; 1 = algo falhou, não publique;
2 = alguma checagem não pôde rodar (falta node ou Playwright), não é aprovação.
Precisa do Node. O passo 3 precisa do Playwright com Chromium.
"""
import os, re, shutil, subprocess, sys, tempfile

PASTA = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(PASTA)

falhas, pulados = [], []


def titulo(t):
    print("\n== " + t)


def scripts_embutidos(html):
    """Lista (linha_inicial, código) de cada <script> sem src."""
    out = []
    for m in re.finditer(r"<script(\s[^>]*)?>(.*?)</script>", html, re.S | re.I):
        attrs = m.group(1) or ""
        if "src=" in attrs.lower():
            continue
        if re.search(r'type\s*=\s*["\'](?!text/javascript|module)', attrs, re.I):
            continue   # JSON ou outro tipo que não é JS
        linha = html.count("\n", 0, m.start(2)) + 1
        out.append((linha, m.group(2)))
    return out


def checar_sintaxe(html):
    titulo("1. Sintaxe do JavaScript")
    node = shutil.which("node")
    if not node:
        pulados.append("sintaxe (node não encontrado)")
        print("PULADO  node não está instalado")
        return
    blocos = scripts_embutidos(html)
    if not blocos:
        falhas.append("nenhum <script> encontrado")
        print("FALHOU  nenhum <script> encontrado no arquivo")
        return
    for linha0, codigo in blocos:
        with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False, encoding="utf-8") as f:
            f.write(codigo)
            tmp = f.name
        try:
            r = subprocess.run([node, "--check", tmp], capture_output=True, text=True)
        finally:
            os.unlink(tmp)
        if r.returncode == 0:
            print("OK      script da linha %d (%d linhas)" % (linha0, codigo.count("\n") + 1))
            continue
        # traduz a linha do arquivo temporário para a linha do index.html
        msg = r.stderr.replace(tmp, "index.html")
        msg = re.sub(r"index\.html:(\d+)",
                     lambda m: "index.html:%d" % (int(m.group(1)) + linha0 - 1), msg)
        msg = "\n".join(l for l in msg.splitlines() if not l.startswith("    at ")
                         and not l.startswith("Node.js v"))
        falhas.append("sintaxe do script da linha %d" % linha0)
        print("FALHOU  script da linha %d\n%s" % (linha0, msg.strip()))


def checar_ids(html):
    titulo("2. ids usados no script existem no HTML")
    sem_script = re.sub(r"<script\b.*?</script>", "", html, flags=re.S | re.I)
    declarados = re.findall(r'\sid\s*=\s*["\']([^"\']+)["\']', sem_script)
    codigo = "\n".join(c for _, c in scripts_embutidos(html))
    # ids que o próprio script cria: el.id="x" ou setAttribute("id","x")
    criados = set(re.findall(r'\.id\s*=\s*["\']([^"\']+)["\']', codigo))
    criados |= set(re.findall(r'setAttribute\(\s*["\']id["\']\s*,\s*["\']([^"\']+)["\']', codigo))
    usados = set(re.findall(r'getElementById\(\s*["\']([^"\']+)["\']', codigo))
    for sel in re.findall(r'(?:\$|querySelector(?:All)?)\(\s*["\']([^"\']+)["\']', codigo):
        usados |= set(re.findall(r"#([A-Za-z][\w-]*)", sel))
    existentes = set(declarados) | criados
    faltando = sorted(usados - existentes)
    repetidos = sorted({i for i in declarados if declarados.count(i) > 1})
    if faltando:
        falhas.append("ids inexistentes: " + ", ".join(faltando))
        print("FALHOU  usados no script e ausentes no HTML: " + ", ".join(faltando))
    else:
        print("OK      %d ids usados, todos existem" % len(usados))
    if repetidos:
        falhas.append("ids repetidos: " + ", ".join(repetidos))
        print("FALHOU  ids declarados mais de uma vez: " + ", ".join(repetidos))


def checar_navegador(arquivo):
    titulo("3. Testes no navegador")
    node = shutil.which("node")
    if not node:
        pulados.append("navegador (node não encontrado)")
        print("PULADO  node não está instalado")
        return
    r = subprocess.run([node, os.path.join(PASTA, "teste_navegador.js"), arquivo],
                       capture_output=True, text=True, timeout=600)
    print((r.stdout + r.stderr).rstrip())
    if r.returncode == 3:
        pulados.append("navegador (Playwright não instalado)")
    elif r.returncode != 0:
        falhas.append("testes no navegador")


if __name__ == "__main__":
    arquivo = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(RAIZ, "index.html"))
    print("Verificando " + arquivo)
    html = open(arquivo, encoding="utf-8").read()
    checar_sintaxe(html)
    checar_ids(html)
    checar_navegador(arquivo)

    print()
    if falhas:
        print("NÃO PUBLIQUE. Falhou: " + "; ".join(falhas))
        sys.exit(1)
    if pulados:
        print("INCOMPLETO. Não rodou: " + "; ".join(pulados) + ". Isto não é uma aprovação.")
        sys.exit(2)
    print("Tudo certo: pode publicar.")
