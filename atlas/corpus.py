"""Descarga y normaliza el corpus desde Wikisource: texto limpio + metadatos del encabezado."""
from __future__ import annotations

import json
import re
from pathlib import Path

from . import wikisource as ws
from .canon import AUTORES, OBRAS

DESTINO = Path("datos/obras")

# Año de primera publicación cuando la página de Wikisource no lo trae. Son referencias generales de
# historia literaria y se marcan como "referencia" para poder verificarlas una por una.
ANIOS = {"sowol-진달래꽃": 1922, "sowol-산유화": 1925, "sowol-초혼": 1925, "sowol-먼_후일": 1920,
         "yongun-님의_침묵": 1926, "yongun-알_수_없어요": 1926, "yongun-나룻배와_행인": 1926, "jiyong-향수": 1927,
         "jingeon-운수_좋은_날": 1924, "jingeon-B사감과_러브레터": 1925, "jingeon-빈처": 1921, "yujeong-동백꽃": 1936,
         "yujeong-봄봄": 1935, "yujeong-금_따는_콩밭": 1935, "hyoseok-낙엽을_태우면서": 1938,
         "dongin-감자": 1925, "sang-날개": 1936, "dongin-배따라기": 1921}

MARCA_ORIGINAL = "'" * 3 + "원문" + "'" * 3
MARCA_MODERNO = "'" * 3 + "현대어" + "'" * 3


def _cabecera(wt: str) -> dict:
    m = re.search(r"\{\{\s*(머리말|header)[^{}]*?\}\}", wt, re.S | re.I)
    if not m:
        return {}
    campos = {}
    for k, v in re.findall(r"\|\s*([^=|]+?)\s*=\s*([^|}]*)", m.group(0)):
        campos[k.strip()] = re.sub(r"\[\[(?:[^|\]]*\|)?([^\]]*)\]\]", r"\1", v).strip()
    return campos


def _anio(cab: dict) -> int | None:
    for k in ("연도", "출판연도", "발표", "year", "설명"):
        m = re.search(r"(18[89]\d|19[0-5]\d)", cab.get(k, ""))
        if m:
            return int(m.group(1))
    return None


def slug(autor: str, titulo: str) -> str:
    base = re.sub(r"\s*\(.*?\)", "", titulo.split("/")[-1]).strip()
    return f"{AUTORES[autor]['rr'].split()[-1].lower()}-{base}".replace(" ", "_")


def _texto(titulo: str, wt: str) -> tuple[str, str | None]:
    if "<pages" in wt:  # texto transcluido desde el facsímil: usar la versión renderizada
        t = ws.texto_de_html(ws.html_renderizado(titulo))
        return re.split(r"\n\s*라이선스\s*\n", t)[0].strip(), None
    if MARCA_ORIGINAL in wt:  # edición con texto modernizado y ortografía original
        moderno, orig = wt.split(MARCA_ORIGINAL, 1)
        return ws.limpiar(moderno.split(MARCA_MODERNO)[-1]), ws.limpiar(orig)
    return ws.limpiar(wt), None


def descargar(forzar: bool = False) -> list[dict]:
    DESTINO.mkdir(parents=True, exist_ok=True)
    salida = []
    for autor, pagina, genero in OBRAS:
        oid = slug(autor, pagina)
        f = DESTINO / f"{oid}.json"
        if f.exists() and not forzar:
            salida.append(json.loads(f.read_text()))
            continue
        try:
            titulo, wt = ws.wikitexto(pagina)
        except KeyError:
            print("no encontrada:", pagina)
            continue
        cab = _cabecera(wt)
        texto, original = _texto(titulo, wt)
        anio = _anio(cab)
        d = {"id": oid, "autor": autor, "autor_es": AUTORES[autor]["es"],
             "titulo": re.sub(r"\s*\(.*?\)", "", titulo.split("/")[-1]).strip(),
             "genero": genero, "anio": anio or ANIOS.get(oid),
             "anio_fuente": "Wikisource" if anio else ("referencia" if oid in ANIOS else None),
             "fuente": f"https://ko.wikisource.org/wiki/{titulo.replace(' ', '_')}",
             "coleccion": titulo.split("/")[0] if "/" in titulo else None,
             "licencia": "Dominio público (Wikisource)", "caracteres": len(texto),
             "texto": texto, "texto_original": original}
        f.write_text(json.dumps(d, ensure_ascii=False, indent=1))
        print(f"{oid}: {len(texto)} caracteres, año {d['anio']} ({d['anio_fuente']})" + (" + original" if original else ""))
        salida.append(d)
    return salida


if __name__ == "__main__":
    descargar()
