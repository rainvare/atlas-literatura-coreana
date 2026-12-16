"""Lee las obras del canon desde el volcado completo de Wikisource en coreano (dumps.wikimedia.org o
espejo), sin pedir página por página. Resuelve las transclusiones <pages index=… from=… to=…/>.

    python -m atlas.volcado ruta/kowikisource-AAAAMMDD-pages-articles.xml.bz2
"""
from __future__ import annotations

import bz2
import json
import re
import sys
import xml.etree.ElementTree as ET

from . import corpus
from . import wikisource as ws
from .canon import AUTORES, OBRAS

RX_PAGES = re.compile(r'<pages\s+index="([^"]+)"\s+from=["\']?(\d+)["\']?\s+to=["\']?(\d+)["\']?[^>]*/>')


def _paginas(ruta: str):
    with bz2.open(ruta, "rb") as f:
        for _, el in ET.iterparse(f, events=("end",)):
            if el.tag.endswith("}page"):
                ns = el.find("{*}ns").text
                titulo = el.find("{*}title").text
                red = el.find("{*}redirect")
                texto = el.find("{*}revision/{*}text").text or ""
                yield ns, titulo, (red.get("title") if red is not None else None), texto
                el.clear()


def leer(ruta: str) -> dict:
    buscadas = {p for _, p, _ in OBRAS}
    prefijos = tuple(p + "/" for p in buscadas)
    textos, redir = {}, {}
    for ns, t, red, wt in _paginas(ruta):
        if ns == "0" and (t in buscadas or t.startswith(prefijos)):
            if red:
                redir[t] = red
            else:
                textos[t] = wt
    for t, destino in redir.items():  # una pasada más para redirecciones
        buscadas.add(destino)
    faltan = {d for d in redir.values() if d not in textos}
    necesarias = set()
    for wt in textos.values():
        for idx, a, b in RX_PAGES.findall(wt):
            necesarias |= {f"{idx}/{n}" for n in range(int(a), int(b) + 1)}
    paginas = {}
    if faltan or necesarias:
        for ns, t, red, wt in _paginas(ruta):
            if ns == "0" and t in faltan:
                textos[t] = wt
            elif ns != "0" and ":" in t and t.split(":", 1)[1] in necesarias:
                paginas[t.split(":", 1)[1]] = wt
    return {"textos": textos, "redir": redir, "paginas": paginas}


def _resolver(wt: str, paginas: dict) -> str:
    def rep(m):
        idx, a, b = m.group(1), int(m.group(2)), int(m.group(3))
        partes = []
        for n in range(a, b + 1):
            p = paginas.get(f"{idx}/{n}", "")
            p = re.sub(r"<noinclude>.*?</noinclude>", "", p, flags=re.S)
            partes.append(p)
        return "\n".join(partes)
    return RX_PAGES.sub(rep, wt)


def construir(ruta: str):
    d = leer(ruta)
    corpus.DESTINO.mkdir(parents=True, exist_ok=True)
    n = 0
    for autor, pagina, genero in OBRAS:
        titulo = d["redir"].get(pagina, pagina)
        wt = d["textos"].get(titulo)
        if wt is None:
            print("no está en el volcado:", pagina)
            continue
        wt = _resolver(wt, d["paginas"])
        cab = corpus._cabecera(wt)
        if corpus.MARCA_ORIGINAL in wt:
            moderno, orig = wt.split(corpus.MARCA_ORIGINAL, 1)
            texto, original = ws.limpiar(moderno.split(corpus.MARCA_MODERNO)[-1]), ws.limpiar(orig)
        else:
            texto, original = ws.limpiar(wt), None
        if original is None and "\n현대어\n" in "\n" + texto + "\n":  # original + versión modernizada (Han Yong-un)
            orig, moderno = re.split(r"(?m)^현대어\s*$", texto, maxsplit=1)
            texto, original = moderno.strip(), orig.strip()
        if len(texto) < 40:  # página índice de una obra en capítulos
            subs = sorted(k for k in d["textos"] if k.startswith(titulo + "/"))
            texto = "\n\n".join(ws.limpiar(_resolver(d["textos"][s], d["paginas"])) for s in subs)
        oid = corpus.slug(autor, pagina)
        anio = corpus._anio(cab)
        o = {"id": oid, "autor": autor, "autor_es": AUTORES[autor]["es"],
             "titulo": re.sub(r"\s*\(.*?\)", "", titulo.split("/")[-1]).strip(), "genero": genero,
             "anio": anio or corpus.ANIOS.get(oid),
             "anio_fuente": "Wikisource" if anio else ("referencia" if oid in corpus.ANIOS else None),
             "fuente": f"https://ko.wikisource.org/wiki/{titulo.replace(' ', '_')}",
             "coleccion": titulo.split("/")[0] if "/" in titulo else None,
             "licencia": "Dominio público (Wikisource)", "caracteres": len(texto), "texto": texto,
             "texto_original": original}
        (corpus.DESTINO / f"{oid}.json").write_text(json.dumps(o, ensure_ascii=False, indent=1))
        n += 1
        print(f"{oid}: {len(texto)} caracteres, año {o['anio']} ({o['anio_fuente']})" + (" + original" if original else ""))
    print(f"{n} obras")


if __name__ == "__main__":
    construir(sys.argv[1])
