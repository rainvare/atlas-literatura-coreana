"""Comprobaciones del corpus y de los datos que consume la web (ejecutar después de `python -m atlas.construir`)."""
import json
from pathlib import Path

import pytest

from atlas.analisis import analizar_linea, depurar, lema
from atlas.glosario import romanizar

RAIZ = Path(__file__).resolve().parent.parent
WEB = RAIZ / "docs" / "datos"


def cargar(nombre):
    return json.loads((WEB / nombre).read_text(encoding="utf-8"))


def test_lema_de_verbos_y_adjetivos():
    assert lema("가", "VV") == "가다"
    assert lema("푸르", "VA") == "푸르다"
    assert lema("하늘", "NNG") == "하늘"


def test_analisis_conserva_las_palabras():
    linea = "나 보기가 역겨워 가실 때에는"
    palabras = analizar_linea(linea)
    assert [p["w"] for p in palabras] == linea.split()
    assert any(m[2] == "보다" for m in palabras[1]["m"])


def test_romanizacion_de_respaldo():
    assert romanizar("하늘") == "haneul"
    assert romanizar("별") == "byeol"


def test_depurar_quita_encabezados_de_pagina():
    limpio = depurar("← 이전 쪽\n123 김유정 ― 봄봄\n본문 첫 줄\n124 김유정 ― 봄봄\n본문 둘째 줄")
    assert limpio == "본문 첫 줄\n본문 둘째 줄"


@pytest.fixture(scope="module")
def obras():
    return cargar("obras.json")


def test_cada_obra_tiene_su_archivo_y_licencia(obras):
    assert len(obras) >= 30
    for o in obras:
        d = cargar(f"obra/{o['id']}.json")
        assert d["lineas"], o["id"]
        assert o["licencia"] and o["fuente"].startswith("https://ko.wikisource.org")


def test_traducciones_de_trabajo_alineadas(obras):
    trad = json.loads((RAIZ / "datos" / "traducciones_trabajo.json").read_text(encoding="utf-8"))
    for oid, versos in trad.items():
        if oid.startswith("_"):
            continue
        d = cargar(f"obra/{oid}.json")
        no_vacias = [ln for ln in d["texto"] if ln.strip()]
        assert len(no_vacias) == len(versos), oid
        assert len(d["traduccion"]) == len(versos), oid


def test_lugares_dentro_de_asia_oriental_y_con_menciones():
    for l in cargar("lugares.json"):
        assert 25 < l["lat"] < 50 and 115 < l["lon"] < 145, l["ko"]
        assert l["menciones"], l["ko"]


def test_red_sin_aristas_sueltas():
    red = cargar("red.json")
    ids = {n["id"] for n in red["nodos"]}
    for a in red["aristas"]:
        assert a["a"] in ids and a["b"] in ids


def test_concordancia_apunta_a_lineas_existentes():
    conc, textos = cargar("concordancia.json"), cargar("textos.json")
    for lema_, apariciones in list(conc["lemas"].items())[:500]:
        for i, k in apariciones:
            assert k < len(textos[conc["obras"][i]])


def test_glosas_automaticas_marcadas():
    glos = json.loads((RAIZ / "datos" / "glosario.json").read_text(encoding="utf-8"))
    for g in glos.values():
        if "es" in g:
            assert g["es_fuente"] in ("auto", "wikcionario")
