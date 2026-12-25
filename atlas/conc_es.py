"""Índice de concordancias en español, a partir de las traducciones literarias publicadas.

Se escribe en docs/datos/conc_es/<inicial>.json: {palabra_normalizada: [[obra, parte, línea], ...]}.
La palabra se normaliza en minúsculas y sin tildes (la ñ se conserva), así «Océano» y «oceano» coinciden.
"""
import json
import re
import unicodedata
from collections import defaultdict
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
DOCS = RAIZ / "docs" / "datos"
PALABRA = re.compile(r"[a-zA-ZáéíóúüñÁÉÍÓÚÜÑ]+")


def normalizar(s):
    s = s.lower().replace("ñ", "\0")
    s = "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn")
    return s.replace("\0", "ñ")


def inicial(w):
    c = w[0]
    return c if "a" <= c <= "z" or c == "ñ" else "x"


def construir():
    obras = {o["id"]: o for o in json.loads((DOCS / "obras.json").read_text())}
    lit = json.loads((DOCS / "traducciones_literarias.json").read_text())
    textos = [(obras[k]["i"], 0, v) for k, v in lit.items() if k in obras]
    for f in (DOCS / "trad").glob("*.json"):
        i, p = map(int, f.stem.split("-"))
        if p:
            textos.append((i, p, json.loads(f.read_text())))
    idx = defaultdict(lambda: defaultdict(list))
    for i, p, lineas in textos:
        for l, ln in enumerate(lineas):
            vistos = set()
            for m in PALABRA.finditer(ln or ""):
                w = normalizar(m.group())
                if len(w) < 3 or w in vistos:
                    continue
                vistos.add(w)
                idx[inicial(w)][w].append([i, p, l])
    destino = DOCS / "conc_es"
    destino.mkdir(exist_ok=True)
    for f in destino.glob("*.json"):
        f.unlink()
    for k, d in idx.items():
        (destino / f"{k}.json").write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")))
    print(f"concordancias en español: {sum(len(d) for d in idx.values())} palabras")


if __name__ == "__main__":
    construir()
