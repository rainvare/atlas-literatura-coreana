"""Limpieza final y análisis de cada obra: frases, palabras (eojeol) con sus morfemas, estadísticas de estilo.

Morfología con Kiwi (kiwipiepy). Las formas en ortografía anterior a 1933 se analizan peor:
por eso cada obra informa qué parte de sus palabras reconoció el analizador.
"""
from __future__ import annotations

import math
import re
from collections import Counter

from kiwipiepy import Kiwi

_kiwi = None


def kiwi() -> Kiwi:
    global _kiwi
    if _kiwi is None:
        _kiwi = Kiwi()
    return _kiwi


RX_ENCABEZADO_PAGINA = re.compile(r"^\d{2,5}\s*\S.*(—|―).*$")
RX_HANJA = re.compile(r"[一-鿿]")
RX_HANGUL = re.compile(r"[가-힣]")
RX_ARCAICO = re.compile(r"[ᄀ-ᇿㅤꥠ-꥿ힰ-퟿]")  # jamo arcaicos (ㆍ, ᄭ, ᄯ…)

CONTENIDO = {"NNG", "NNP", "VV", "VA", "MAG", "XR"}
FUNCION = {"JKS", "JKC", "JKG", "JKO", "JKB", "JKV", "JKQ", "JX", "JC", "EP", "EF", "EC", "ETN", "ETM", "XSV", "XSA", "VCP", "VX"}


def depurar(t: str) -> str:
    """Quita lo que Wikisource agrega alrededor del texto: navegación, cajas de proyectos hermanos,
    encabezados corridos del facsímil."""
    if "자매 프로젝트" in t or t.lstrip().startswith("←"):
        lineas = t.split("\n")
        idx = [i for i, l in enumerate(lineas) if RX_ENCABEZADO_PAGINA.match(l.strip())]
        if idx:
            lineas = lineas[idx[0] + 1:]
        else:
            corte = max((i for i, l in enumerate(lineas) if "자매 프로젝트" in l or l.strip() == "→"), default=-1)
            lineas = lineas[corte + 1:]
        lineas = [l for l in lineas if not RX_ENCABEZADO_PAGINA.match(l.strip())]
        t = "\n".join(lineas)
    t = re.sub(r"[ \t]+\n", "\n", t)
    t = re.sub(r"\n{3,}", "\n\n", t).strip()
    return t


def lema(form: str, tag: str) -> str:
    return form + "다" if tag.startswith(("VV", "VA", "VX", "VCP", "VCN")) else form


def analizar_linea(linea: str) -> list[dict]:
    """Palabras (eojeol) de una línea con sus morfemas: [{"w": "보기가", "m": [["보","VV","보다"], …]}]."""
    toks = kiwi().tokenize(linea)
    palabras, pos = [], 0
    for w in re.finditer(r"\S+", linea):
        ms = [[t.form, t.tag, lema(t.form, t.tag)] for t in toks if w.start() <= t.start < w.end()]
        palabras.append({"w": w.group(0), "m": ms})
        pos = w.end()
    return palabras


def analizar_obra(o: dict) -> dict:
    texto = depurar(o["texto"])
    lineas = texto.split("\n")
    estructura = [analizar_linea(l) if l.strip() else [] for l in lineas]
    morfemas = [m for ln in estructura for w in ln for m in w["m"]]
    palabras = [w for ln in estructura for w in ln]
    lemas_cont = Counter(m[2] for m in morfemas if m[1] in CONTENIDO and len(m[2]) > 1)
    funcion = Counter(m[0] + "/" + m[1] for m in morfemas if m[1] in FUNCION)
    frases = [s for s in re.split(r"(?<=[.?!。])\s+|\n", texto) if s.strip()]
    reconocidas = sum(1 for w in palabras if w["m"] and not any(m[1].startswith(("UN", "SW")) for m in w["m"]))
    dialogo = sum(len(x) for x in re.findall(r"[\"“「『][^\"”」』]{1,400}[\"”」』]", texto))
    n_pal = max(len(palabras), 1)
    return {
        "texto": texto, "lineas": estructura,
        "stats": {
            "palabras": len(palabras), "frases": len(frases),
            "palabras_por_frase": round(len(palabras) / max(len(frases), 1), 1),
            "diversidad": round(len(set(m[2] for m in morfemas if m[1] in CONTENIDO)) / max(1, math.sqrt(sum(lemas_cont.values()))), 2),
            "hanja_pct": round(100 * len(RX_HANJA.findall(texto)) / max(1, len(RX_HANJA.findall(texto)) + len(RX_HANGUL.findall(texto))), 1),
            "arcaico": bool(RX_ARCAICO.search(texto)),
            "dialogo_pct": round(100 * dialogo / max(1, len(texto)), 1),
            "reconocidas_pct": round(100 * reconocidas / n_pal, 1),
        },
        "lemas": lemas_cont.most_common(400),
        "funcion": dict(funcion),
    }


def tfidf_distintivas(obras: dict[str, dict], k: int = 12) -> dict[str, list]:
    """Palabras que distinguen a cada obra frente al resto del corpus."""
    df = Counter()
    for a in obras.values():
        df.update({l for l, _ in a["lemas"]})
    n = len(obras)
    out = {}
    for oid, a in obras.items():
        tot = sum(c for _, c in a["lemas"]) or 1
        esc = [(l, c / tot * math.log((n + 1) / (df[l] + 0.5))) for l, c in a["lemas"] if c >= 2]
        out[oid] = [l for l, _ in sorted(esc, key=lambda x: -x[1])[:k]]
    return out


def mapa_estilo(obras: dict[str, dict], n_rasgos: int = 60) -> dict[str, list[float]]:
    """Proyección 2D (PCA) de las frecuencias relativas de palabras funcionales: obras con estilo
    parecido quedan cerca. Es estilometría clásica (Burrows), sin modelos de lenguaje."""
    import numpy as np
    tot = Counter()
    for a in obras.values():
        tot.update(a["funcion"])
    rasgos = [f for f, _ in tot.most_common(n_rasgos)]
    ids = list(obras)
    X = np.array([[obras[i]["funcion"].get(f, 0) / max(1, sum(obras[i]["funcion"].values())) for f in rasgos] for i in ids])
    X = (X - X.mean(0)) / (X.std(0) + 1e-9)
    u, s, vt = np.linalg.svd(X, full_matrices=False)
    P = u[:, :2] * s[:2]
    return {i: [round(float(P[k, 0]), 3), round(float(P[k, 1]), 3)] for k, i in enumerate(ids)}
