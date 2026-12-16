"""Genera los datos estáticos de la web (web/datos/) a partir del corpus, el glosario y las capas curadas.

    python -m atlas.construir
"""
from __future__ import annotations

import json
import os
import re
from collections import Counter, defaultdict
from pathlib import Path

from . import contexto
from .analisis import CONTENIDO, analizar_obra, mapa_estilo, tfidf_distintivas
from .autores_datos import ESCUELAS, NACIMIENTO
from .canon import AUTORES

RAIZ = Path(__file__).resolve().parent.parent
DATOS = RAIZ / "datos"
SALIDA = RAIZ / "docs" / "datos"


def _guardar(nombre: str, obj) -> None:
    p = SALIDA / nombre
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def _periodo(anio: int) -> str:
    for p in contexto.PERIODOS:
        if p["desde"] <= anio < p["hasta"]:
            return p["id"]
    return contexto.PERIODOS[-1]["id"]


def construir() -> None:
    obras_raw = {json.loads(p.read_text())["id"]: json.loads(p.read_text()) for p in sorted((DATOS / "obras").glob("*.json"))}
    analisis = {oid: analizar_obra(o) for oid, o in obras_raw.items()}
    distintivas = tfidf_distintivas(analisis)
    estilo = mapa_estilo(analisis)
    glos = json.loads((DATOS / "glosario.json").read_text())
    trad = json.loads((DATOS / "traducciones_trabajo.json").read_text())
    lugares_cur = json.loads((DATOS / "lugares_curados.json").read_text())

    # Lugares: menciones por obra (búsqueda literal del nombre en el texto depurado).
    lugares = []
    for l in lugares_cur:
        menc = {oid: a["texto"].count(l["ko"]) for oid, a in analisis.items()}
        menc = {k: v for k, v in menc.items() if v}
        if menc:
            lugares.append({**l, "menciones": menc})

    obras, conc = [], defaultdict(list)
    ids = list(obras_raw)
    for i, oid in enumerate(ids):
        o, a = obras_raw[oid], analisis[oid]
        lineas = a["lineas"]
        # Traducción de trabajo alineada a las líneas no vacías.
        tr = trad.get(oid)
        tr_por_linea = {}
        if tr:
            no_vacias = [k for k, ln in enumerate(a["texto"].split("\n")) if ln.strip()]
            tr_por_linea = dict(zip(no_vacias, tr))
        lemas_obra = set()
        compacto = []
        for k, ln in enumerate(lineas):
            fila = []
            for w in ln:
                fila.append([w["w"], [m[:2] if m[2] == m[0] else m for m in w["m"]]])
                for m in w["m"]:
                    lemas_obra.add(m[2])
                    if m[1] in CONTENIDO and len(m[2]) > 1 and [i, k] not in conc[m[2]][-1:]:
                        conc[m[2]].append([i, k])
            compacto.append(fila)
        mini_glos = {l: glos[l] for l in lemas_obra if l in glos}
        notas = [{"t": t, "es": es, "en": en} for t, es, en in contexto.NOTAS.get(oid, [])]
        _guardar(f"obra/{oid}.json", {
            "id": oid, "lineas": compacto, "texto": a["texto"].split("\n"),
            "traduccion": {str(k): v for k, v in tr_por_linea.items()},
            "original": o.get("texto_original"), "glosario": mini_glos, "notas": notas,
        })
        aut = AUTORES[o["autor"]]
        obras.append({
            "id": oid, "i": i, "titulo": o["titulo"].split("/")[-1],
            "titulo_es": contexto.TITULOS.get(oid, ("", ""))[0], "titulo_en": contexto.TITULOS.get(oid, ("", ""))[1], "autor": o["autor"], "autor_es": aut["es"],
            "genero": o["genero"], "anio": o["anio"], "periodo": _periodo(o["anio"]),
            "fuente": o["fuente"], "licencia": o.get("licencia", "Dominio público"),
            "stats": a["stats"], "distintivas": distintivas[oid], "estilo": estilo[oid],
            "lemas_top": a["lemas"][:30], "traduccion": bool(tr), "original": bool(o.get("texto_original")),
            "lugares": [l["ko"] for l in lugares if oid in l["menciones"]],
        })

    # Concordancias: solo lemas de contenido; se recorta a 300 apariciones por lema.
    _guardar("concordancia.json", {"obras": ids, "lemas": {l: v[:300] for l, v in conc.items()}})
    # Texto plano de todo el corpus, para la búsqueda literal.
    _guardar("textos.json", {oid: analisis[oid]["texto"].split("\n") for oid in ids})
    _guardar("obras.json", obras)
    _guardar("lugares.json", lugares)

    autores = []
    for ko, a in AUTORES.items():
        lug = NACIMIENTO.get(ko)
        nota = contexto.AUTORES_NOTA.get(ko, ("", "", ""))
        autores.append({"ko": ko, **a, "nac_lugar_ko": lug[0], "nac_lugar": lug[1], "coord": [lug[2], lug[3]],
                        "nota_es": nota[0], "nota_en": nota[1], "nota_ko": nota[2],
                        "obras": [o["id"] for o in obras if o["autor"] == ko]})
    _guardar("autores.json", autores)

    # Red: autores ↔ grupos, revistas, escuelas y corrientes.
    nodos = [{"id": a["ko"], "tipo": "autor", "es": a["es"], "en": a["rr"], "ko": a["ko"]} for a in autores]
    aristas = []
    for g in contexto.GRUPOS:
        nodos.append({"id": g["id"], "tipo": g["tipo"], "es": g["es"], "en": g["en"], "ko": g["ko"], "anio": g["anio"],
                      "nota_es": g["nota_es"], "nota_en": g["nota_en"], "nota_ko": g["nota_ko"]})
        aristas += [{"a": m, "b": g["id"]} for m in g["miembros"]]
    for ko, e in ESCUELAS.items():
        nodos.append({"id": ko, "tipo": "escuela", "es": e["es"], "en": e["en"], "ko": ko})
        aristas += [{"a": m, "b": ko} for m in e["miembros"]]
    _guardar("red.json", {"nodos": nodos, "aristas": aristas})
    _guardar("periodos.json", contexto.PERIODOS)

    # Traducciones publicadas al español (catálogo LTI Korea), si el script ya se ejecutó.
    p = DATOS / "traducciones_es.json"
    _guardar("traducciones_es.json", json.loads(p.read_text()) if p.exists() else {"pendiente": True, "registros": []})

    # Resumen del glosario para la portada.
    fuentes = Counter(g.get("es_fuente", "sin glosa" if "en" not in g else "solo inglés") for g in glos.values())
    _guardar("resumen.json", {"obras": len(obras), "autores": len(autores), "lugares": len(lugares),
                              "palabras": sum(o["stats"]["palabras"] for o in obras), "lemas": len(glos),
                              "glosas": dict(fuentes), "traducidas": sum(o["traduccion"] for o in obras)})
    print(f"{len(obras)} obras, {len(lugares)} lugares, {len(conc)} lemas en concordancia → {SALIDA}")


if __name__ == "__main__":
    construir()
