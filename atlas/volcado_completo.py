"""Corpus completo: todas las obras literarias de autores coreanos modernos de dominio público
que tiene Wikisource coreano, a partir de las listas de obras de cada página de autor.

    python -m atlas.volcado_completo cargar ruta/kowikisource-…-pages-articles.xml.bz2   # crea datos/ws.db
    python -m atlas.volcado_completo construir                                            # escribe datos/obras/

Criterios:
- Autor coreano (nacionalidad Joseon, Imperio coreano, colonia, Corea del Sur o del Norte) nacido entre 1840 y 1935.
- Dominio público en Corea: autor muerto en 1962 o antes (plazo de 30 o 50 años vencido antes de la ampliación
  a 70 años de 2013). Los autores con fecha de muerte desconocida (muchos escritores que pasaron al Norte)
  quedan fuera hasta verificarlos uno por uno.
- Solo secciones literarias de la lista del autor (poesía, narrativa, ensayo, teatro); se excluyen traducciones.
- Los poemarios se dividen en poemas; las novelas por entregas se unen en una obra con partes.
"""
from __future__ import annotations

import bz2
import json
import re
import sqlite3
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

from .wikisource import limpiar

RAIZ = Path(__file__).resolve().parent.parent
DB = RAIZ / "datos" / "ws.db"
DESTINO = RAIZ / "datos" / "obras"
NACIONES = {"일제 강점기", "대한민국", "대한제국", "조선", "조선민주주의인민공화국", "북한", "한국", ""}
RX_PAGES = re.compile(r'<pages\s+index="([^"]+)"\s+from=["\']?(\d+)["\']?\s+to=["\']?(\d+)["\']?[^>]*/>')
RX_ITEM = re.compile(r"^\*\s*\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]*))?\]\](.*)$")

GENEROS = [  # (patrón en el encabezado de sección, género); el primero que coincide gana
    (r"번역|번안|역서|외국", None), (r"작곡|악보|노래 ?목록", None), (r"관련|외부|참고|에 대한|평전|연구", None),
    (r"희곡|시나리오|각본|대본", "teatro"),
    (r"동화|동요|아동|소년|소녀|어린이", "infantil"),
    (r"시조|시집|동시|시가|가사|^시$|\b시\b|시\s*\(|산문시|민요|노래", "poesía"),
    (r"소설|단편|장편|중편|연재|추리|탐정|콩트|설화|야담|이야기", "narrativa"),
    (r"수필|산문|기행|평론|논설|논문|서간|편지|일기|칼럼|잡문|감상|비평|사설|연설|글", "ensayo"),
]


def cargar(ruta_bz2: str) -> None:
    """Pasa el volcado XML a SQLite para poder consultar páginas sin releer 1 GB cada vez."""
    DB.parent.mkdir(exist_ok=True)
    db = sqlite3.connect(DB)
    db.execute("create table if not exists p(t text primary key, ns int, red text, wt text)")
    with bz2.open(ruta_bz2, "rb") as f:
        for _, el in ET.iterparse(f, events=("end",)):
            if el.tag.endswith("}page"):
                r = el.find("{*}redirect")
                db.execute("insert or replace into p values(?,?,?,?)", (el.find("{*}title").text, int(el.find("{*}ns").text),
                           r.get("title") if r is not None else None, el.find("{*}revision/{*}text").text or ""))
                el.clear()
    db.commit()


class Wiki:
    def __init__(self, db: Path = DB):
        self.db = sqlite3.connect(db)

    def pagina(self, t: str, saltos: int = 3) -> tuple[str, str] | None:
        t = t.strip().replace("_", " ")
        if t:
            t = t[0].upper() + t[1:]
        fila = self.db.execute("select red, wt from p where t=? and ns=0", (t,)).fetchone()
        if not fila:
            return None
        if fila[0] and saltos:
            return self.pagina(fila[0], saltos - 1)
        return t, fila[1]

    def subpaginas(self, t: str) -> list[str]:
        return [r[0] for r in self.db.execute("select t from p where ns=0 and red is null and t like ? escape '\\'",
                                              (t.replace("%", "\\%").replace("_", "\\_") + "/%",))]

    def resolver(self, wt: str) -> str:
        def rep(m):
            idx, a, b = m.group(1), int(m.group(2)), int(m.group(3))
            partes = []
            for n in range(a, min(b, a + 400) + 1):
                f = self.db.execute("select wt from p where t=?", (f"페이지:{idx}/{n}",)).fetchone()
                if f:
                    partes.append(re.sub(r"<noinclude>.*?</noinclude>", "", f[0], flags=re.S))
            return "\n".join(partes)
        return RX_PAGES.sub(rep, wt)


def _campo(wt: str, k: str) -> str:
    m = re.search(r"\|\s*" + k + r"\s*=\s*([^\n|]*)", wt)
    return m.group(1).strip() if m else ""


def _anio(s: str) -> int | None:
    m = re.search(r"(1[89]\d\d)", s)
    return int(m.group(1)) if m else None


def autores(w: Wiki) -> list[dict]:
    out = []
    for t, wt in w.db.execute("select t, wt from p where ns=100 and red is null"):
        nac, muerte = _anio(_campo(wt, "탄생 연도")), _anio(_campo(wt, "사망 연도"))
        nacion = _campo(wt, "국적")
        if nac is None or not (1840 <= nac <= 1935) or nacion not in NACIONES:
            continue
        out.append({"ko": t.split(":", 1)[1], "hanja": _campo(wt, "다른 표기"), "nac": nac, "muerte": muerte,
                    "nacion": nacion, "descripcion": _campo(wt, "설명"), "wt": wt,
                    "dominio_publico": muerte is not None and muerte <= 1962})
    return out


def _genero(encabezado: str) -> str | None | bool:
    for patron, g in GENEROS:
        if re.search(patron, encabezado):
            return g
    return False  # sección sin género reconocible


def lista_obras(wt: str) -> list[dict]:
    """Recorre la lista de obras de la página de autor: [[Título]] (año) bajo encabezados de género."""
    seccion, genero, obras = "", False, []
    for linea in wt.split("\n"):
        h = re.match(r"^(=+)\s*(.*?)\s*=+\s*$", linea)
        if h:
            seccion = h.group(2)
            if seccion not in ("저작", "작품", "작품 목록"):
                genero = _genero(seccion)
            continue
        anidada = re.match(r"^\*{2,}", linea.strip())
        if anidada and genero and obras:  # «** [[poema]], [[poema]]…»: obras dentro de un libro de la lista
            for destino, etiqueta in re.findall(r"\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]*))?\]\]", linea):
                obras.append({"pagina": destino.strip(), "etiqueta": (etiqueta or destino).strip(), "anio": obras[-1]["anio"],
                              "genero": genero, "seccion": seccion, "libro": obras[-1]["pagina"]})
            continue
        m = RX_ITEM.match(linea.strip())
        if m and genero:
            obras.append({"pagina": m.group(1).strip(), "etiqueta": (m.group(2) or m.group(1)).strip(),
                          "anio": _anio(m.group(3)), "genero": genero, "seccion": seccion})
    return obras


def _orden(titulos: list[str], indice_wt: str) -> list[str]:
    enlaces = [re.sub(r"[#|].*", "", e).strip() for e in re.findall(r"\[\[([^\]]+)\]\]", indice_wt)]
    pos = {}
    for i, e in enumerate(enlaces):
        pos.setdefault(e, i)

    def clave(t):
        rel = "/" + t.split("/", 1)[1] if "/" in t else t
        p = pos.get(t, pos.get(rel, pos.get(rel.lstrip("/"), None)))
        nums = [int(n) for n in re.findall(r"\d+", t.rsplit("/", 1)[-1])]
        orden_hl = {"상": 0, "중": 1, "하": 2, "전": 0, "후": 1}
        hl = next((v for k, v in orden_hl.items() if re.search(k + r"(권|편)", t)), 0)
        return (p is None, p or 0, nums, hl, t)
    return sorted(titulos, key=clave)


def _es_indice(texto: str, wt: str) -> bool:
    hangul = len(re.findall(r"[가-힣]", texto))
    return hangul < 120 or (wt.count("[[") > 8 and hangul < 40 * wt.count("[["))


def texto_de(w: Wiki, titulo: str, profundidad: int = 0) -> list[tuple[str, str]]:
    """Devuelve [(título de la parte, texto)] siguiendo subpáginas cuando la página es un índice."""
    p = w.pagina(titulo)
    if not p:
        return []
    t, wt = p
    wt = w.resolver(wt)
    texto, original = _separar_original(wt)
    m = re.search(r"\|\s*(?:저자|지은이|글쓴이|작가)\s*=\s*([^\n|}]*)", wt)
    autor_pag = re.sub(r"\[\[(?:[^:\]]*:)?([^|\]]+)(?:\|[^\]]*)?\]\]", r"\1", m.group(1)).strip() if m else ""
    if not _es_indice(texto, wt) or profundidad > 2:
        return [(t, texto, original, autor_pag)]
    subs = [s for s in w.subpaginas(t) if s.count("/") == t.count("/") + 1]
    if not subs:
        enlazadas = [re.sub(r"[#|].*", "", e).strip() for e in re.findall(r"\[\[([^\]]+)\]\]", wt)]
        subs = [e if not e.startswith("/") else t + e for e in enlazadas
                if (e.startswith("/") or e.startswith(t + "/") or (profundidad == 0 and ":" not in e)) and e != t]
    partes = []
    for s in _orden(list(dict.fromkeys(subs)), wt):
        partes += texto_de(w, s, profundidad + 1)
    return partes or [(t, texto, original, autor_pag)]


MARCA_ORIGINAL, MARCA_MODERNO = "'" * 3 + "원문" + "'" * 3, "'" * 3 + "현대어" + "'" * 3


def _separar_original(wt: str) -> tuple[str, str | None]:
    """Algunas ediciones traen la ortografía original y una versión modernizada: se lee la moderna."""
    if MARCA_ORIGINAL in wt:
        moderno, orig = wt.split(MARCA_ORIGINAL, 1)
        return limpiar(moderno.split(MARCA_MODERNO)[-1]), limpiar(orig)
    texto = limpiar(wt)
    if "\n현대어\n" in "\n" + texto + "\n":
        orig, moderno = re.split(r"(?m)^현대어\s*$", texto, maxsplit=1)
        return moderno.strip(), orig.strip()
    return texto, None


def _slug(s: str) -> str:
    return re.sub(r"[\s/]+", "_", re.sub(r"\s*\([^)]*\)", "", s)).strip("_")[:60]


def construir() -> None:
    w = Wiki()
    DESTINO.mkdir(parents=True, exist_ok=True)
    for f in DESTINO.glob("*.json"):
        f.unlink()
    resumen, vistos, huellas, autores_out = [], set(), set(), []
    for a in sorted(autores(w), key=lambda x: x["ko"]):
        if not a["dominio_publico"]:
            continue
        n_autor = 0
        for item in lista_obras(a["wt"]):
            genero = item["genero"]
            # Se descartan partes cuya cabecera atribuye el texto a otro autor (antologías, libros editados).
            partes = [x for x in texto_de(w, item["pagina"]) if not x[3] or a["ko"] in x[3]]
            if not partes:
                continue
            raiz = partes[0][0].split("/")[0] if partes else item["pagina"]
            separar = genero in ("poesía", "infantil") and len(partes) > 1  # poemario → un poema por obra
            grupos = [[p] for p in partes] if separar else [partes]
            for g in grupos:
                titulo = (g[0][0].rsplit("/", 1)[-1] if separar else item["etiqueta"])
                titulo = re.sub(r"\s*\((?:[^)]*\d{4}[^)]*|" + re.escape(a["ko"]) + r")\)", "", titulo).strip()
                oid = f"{_slug(a['ko'])}-{_slug(titulo)}"
                texto = "\n\n".join(x[1] for x in g).strip()
                original = g[0][2] if len(g) == 1 else None
                huella = re.sub(r"\s+", "", texto)[:400]
                if oid in vistos or huella in huellas or len(re.findall(r"[가-힣]", texto)) < 30:
                    continue
                hanja = len(re.findall(r"[一-鿿]", texto)) / max(1, len(re.findall(r"[가-힣一-鿿]", texto)))
                if hanja > 0.5:  # texto en chino clásico (hanmun): el análisis morfológico no sirve
                    continue
                vistos.add(oid)
                huellas.add(huella)
                o = {"id": oid, "autor": a["ko"], "titulo": titulo, "genero": genero, "seccion": item["seccion"],
                     "anio": item["anio"], "anio_fuente": "Wikisource (página de autor)" if item["anio"] else None,
                     "fuente": "https://ko.wikisource.org/wiki/" + g[0][0].replace(" ", "_"),
                     "coleccion": (raiz if separar else item.get("libro")),
                     "partes": [x[0].split("/", 1)[1] if "/" in x[0] else x[0] for x in g] if len(g) > 1 else None,
                     "licencia": f"Dominio público (autor muerto en {a['muerte']})",
                     "caracteres": len(texto), "texto": texto, "texto_original": original,
                     "texto_partes": [x[1] for x in g] if len(g) > 1 else None}
                (DESTINO / f"{oid}.json").write_text(json.dumps(o, ensure_ascii=False), encoding="utf-8")
                resumen.append((a["ko"], genero, len(texto)))
                n_autor += 1
        if n_autor:
            autores_out.append({k: a[k] for k in ("ko", "hanja", "nac", "muerte", "nacion", "descripcion")} | {"obras": n_autor})
    (RAIZ / "datos" / "autores_wikisource.json").write_text(json.dumps(autores_out, ensure_ascii=False, indent=1), encoding="utf-8")
    from collections import Counter
    print(len(resumen), "obras de", len(autores_out), "autores;", sum(r[2] for r in resumen), "caracteres")
    print(Counter(r[1] for r in resumen))


if __name__ == "__main__":
    if sys.argv[1] == "cargar":
        cargar(sys.argv[2])
    else:
        construir()
