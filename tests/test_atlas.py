"""Comprobaciones del corpus y de los datos que consume la web (ejecutar después de `python -m atlas.construir`)."""
import json
import re
from pathlib import Path

import pytest

from atlas.analisis import depurar, lema
from atlas.autores_datos import nombre_es
from atlas.construir import _analizar_lineas, _trocear, clave
from atlas.glosario import romanizar
from atlas.volcado_completo import _genero, lista_obras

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
    (palabras,) = list(_analizar_lineas([linea]))
    assert [w for w, _ in palabras] == linea.split()
    assert ("보", "VV") in palabras[1][1]


def test_clave_de_fragmento_igual_que_la_web():
    # La web calcula lo mismo en JavaScript: floor((codepoint - 0xAC00) / 28)
    assert clave("하늘") == str((ord("하") - 0xAC00) // 28)
    assert clave("ABC") == "x"


def test_trocear_respeta_parrafos():
    texto = "\n".join(["가" * 900] * 100)
    trozos = _trocear(texto)
    assert len(trozos) > 1 and all(len(t) <= 41_000 for t in trozos)
    assert "\n".join(trozos).replace("\n", "") == texto.replace("\n", "")


def test_romanizacion_y_nombres():
    assert romanizar("하늘") == "haneul"
    assert nombre_es("김소월") == "Kim So-wol"
    assert nombre_es("남궁벽") == "Namgung Byeok"


def test_lista_de_obras_de_pagina_de_autor():
    wt = "== 저작 ==\n=== 시집 ===\n* [[육사시집]] (1946년)\n** [[청포도]], [[광야 (이육사)|광야]]\n=== 번역 ===\n* [[고향 (이육사)|고향]]\n=== 수필 ===\n* [[고란]] (1942년)"
    obras = lista_obras(wt)
    assert [(o["pagina"], o["genero"]) for o in obras] == [("육사시집", "poesía"), ("청포도", "poesía"), ("광야 (이육사)", "poesía"), ("고란", "ensayo")]
    assert obras[3]["anio"] == 1942
    assert _genero("번역 소설") is None


def test_depurar_quita_encabezados_de_pagina():
    limpio = depurar("← 이전 쪽\n123 김유정 ― 봄봄\n본문 첫 줄\n124 김유정 ― 봄봄\n본문 둘째 줄")
    assert limpio == "본문 첫 줄\n본문 둘째 줄"


@pytest.fixture(scope="module")
def obras():
    return cargar("obras.json")


def test_catalogo_y_archivos_de_texto(obras):
    assert len(obras) > 2000
    for o in obras:
        assert o["lic"].startswith("Dominio público") and o["src"].startswith("https://ko.wikisource.org")
        assert (WEB / "texto" / f"{o['i']}-{o['np'] - 1}.json").exists(), o["id"]


def test_solo_autores_de_dominio_publico():
    from atlas.volcado_completo import MUERTES_POSTERIORES
    for a in cargar("autores.json"):
        assert a["ko"] not in MUERTES_POSTERIORES
        if a["ep"] == "moderno" and a["dp"] == "si":
            assert a["muerte"] <= 1962, a["ko"]
        elif a["ep"] == "clasico":
            assert (a["muerte"] or 0) < 1900, a["ko"]


def test_traducciones_de_trabajo_alineadas(obras):
    trad = json.loads((RAIZ / "datos" / "traducciones_trabajo.json").read_text(encoding="utf-8"))
    por_id = {o["id"]: o for o in obras}
    for oid, versos in trad.items():
        if oid.startswith("_"):
            continue
        pieza = cargar(f"texto/{por_id[oid]['i']}-0.json")
        assert len([l for l in pieza["lineas"] if l.strip()]) == len(versos) == len(pieza["traduccion"]), oid


def test_lugares_en_asia_oriental_con_menciones():
    for l in cargar("lugares.json"):
        assert 25 < l["lat"] < 50 and 110 < l["lon"] < 145, l["ko"]
        assert l["menciones"], l["ko"]


def test_red_sin_aristas_sueltas():
    red = cargar("red.json")
    ids = {n["id"] for n in red["nodos"]}
    for a in red["aristas"]:
        assert a["a"] in ids and a["b"] in ids


def test_concordancias_apuntan_a_lineas_existentes(obras):
    conc = cargar(f"conc/{clave('하늘')}.json")["하늘"]
    assert conc[0] >= len(conc[1]) > 0
    for i, p, l in conc[1][:40]:
        pieza = cargar(f"texto/{i}-{p}.json")
        assert "하늘" in pieza["lineas"][l]
    assert len({i for i, _, _ in conc[1]}) > 20  # la muestra recorre muchas obras


def test_cada_palabra_tiene_analisis():
    pieza = cargar("texto/0-0.json")
    palabras = [w for ln in pieza["lineas"] for w in ln.split()]
    morf = {}
    for w in set(palabras):
        morf.update(cargar(f"morf/{clave(w)}.json"))
    assert all(w in morf for w in palabras)


def test_lecturas_hanja():
    hj = cargar("hanja.json")
    assert hj["天"][0] == "천"


def test_sin_restos_de_marcado():
    for o in cargar("obras.json")[:400]:
        pieza = cargar(f"texto/{o['i']}-0.json")
        assert not any(re.search(r"__[A-Z]+__|\{\{|\[\[", l) for l in pieza["lineas"]), o["id"]
