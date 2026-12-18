"""Genera los datos estáticos de la web (docs/datos/) a partir del corpus completo.

    python -m atlas.construir

Salida, pensada para un sitio estático con miles de obras (se carga solo lo que se mira):
  obras.json            catálogo: metadatos, rasgos de estilo y lugares de cada obra
  texto/<i>-<p>.json    líneas de la parte p de la obra i (las novelas se dividen en partes)
  morf/<k>.json         análisis morfológico de cada palabra (eojeol) del corpus, repartido por sílaba inicial
  glosa/<k>.json        glosario por lema, repartido igual
  conc/<k>.json         concordancias por lema: total y hasta 300 apariciones [obra, parte, línea], 3 por obra como máximo
  autores.json, red.json, periodos.json, lugares.json, estilo_autores.json, resumen.json, traducciones_es.json
"""
from __future__ import annotations

import json
import os
import math
import re
import shutil
from collections import Counter, defaultdict
from pathlib import Path

from . import contexto
from .analisis import CONTENIDO, FUNCION, RX_ARCAICO, RX_HANGUL, RX_HANJA, depurar, kiwi, lema, mapa_estilo
from .autores_datos import ESCUELAS, NACIMIENTO, nombre_es

RAIZ = Path(__file__).resolve().parent.parent
DATOS = RAIZ / "datos"
SALIDA = RAIZ / "docs" / "datos"
MAX_PARTE = 40_000  # caracteres por archivo de texto
MAX_CONC = 300
GLOSABLES = CONTENIDO | {"NNB", "NP", "NR", "MM", "MAJ", "IC", "VX"}


def clave(s: str) -> str:
    """Fragmento al que va una palabra o un lema: sílaba inicial sin la consonante final (399 grupos)."""
    c = ord(s[0]) if s else 0
    return str((c - 0xAC00) // 28) if 0xAC00 <= c <= 0xD7A3 else "x"


def _guardar(nombre: str, obj) -> None:
    p = SALIDA / nombre
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def _periodo(anio: int | None) -> str | None:
    if anio is None:
        return None
    for p in contexto.PERIODOS:
        if p["desde"] <= anio < p["hasta"]:
            return p["id"]
    return contexto.PERIODOS[-1]["id"]


def _trocear(texto: str) -> list[str]:
    """Divide un texto largo en trozos de hasta MAX_PARTE caracteres, cortando entre párrafos."""
    if len(texto) <= MAX_PARTE:
        return [texto]
    trozos, actual, n = [], [], 0
    for par in texto.split("\n"):
        if n + len(par) > MAX_PARTE and actual:
            trozos.append("\n".join(actual).strip("\n"))
            actual, n = [], 0
        actual.append(par)
        n += len(par) + 1
    if actual:
        trozos.append("\n".join(actual).strip("\n"))
    return trozos


def _analizar_lineas(lineas: list[str]):
    """Por cada línea, sus palabras con morfemas: [(eojeol, [(forma, etiqueta), …]), …]."""
    no_vacias = [l for l in lineas if l.strip()]
    tokens = iter(kiwi().tokenize(no_vacias)) if no_vacias else iter(())
    for l in lineas:
        if not l.strip():
            yield []
            continue
        toks = next(tokens)
        palabras, j = [], 0
        for w in re.finditer(r"\S+", l):
            ms = []
            while j < len(toks) and toks[j].start < w.end():
                if toks[j].start >= w.start():
                    ms.append((toks[j].form, toks[j].tag))
                j += 1
            palabras.append((w.group(0), ms))
        yield palabras


def _lecturas_hanja(caracteres: Counter) -> dict:
    """Lectura coreana (paquete hanja) y significado en inglés (Wikcionario) de cada carácter chino del corpus."""
    import hanja
    significado = {}
    dic = Path(os.environ.get("ATLAS_KAIKKI", RAIZ / "diccionario" / "kaikki-ko.jsonl"))
    if dic.exists():
        for linea in open(dic, encoding="utf-8"):
            if '"pos": "character"' not in linea:
                continue
            e = json.loads(linea)
            if e.get("word") in caracteres and e["word"] not in significado:
                gl = [g for s in e.get("senses", []) for g in s.get("glosses", [])][:2]
                if gl:
                    significado[e["word"]] = "; ".join(gl)[:80]
    out = {}
    for c in caracteres:
        lect = hanja.translate(c, "substitution")
        out[c] = [lect if lect != c else "", significado.get(c, "")]
    return out


def construir() -> None:
    obras_raw = [json.loads(p.read_text()) for p in sorted((DATOS / "obras").glob("*.json"))]
    trad = json.loads((DATOS / "traducciones_trabajo.json").read_text())
    lugares_cur = json.loads((DATOS / "lugares_curados.json").read_text())
    for d in ("texto", "morf", "glosa", "conc", "obra"):
        shutil.rmtree(SALIDA / d, ignore_errors=True)
    for f in ("textos.json", "concordancia.json"):
        (SALIDA / f).unlink(missing_ok=True)

    morf: dict[str, str] = {}
    frec_lema, frec_tag = Counter(), defaultdict(Counter)
    conc: dict[str, list] = defaultdict(list)
    conc_total, nnp, hanzi = Counter(), Counter(), Counter()
    rasgos, catalogo = {}, []

    for i, o in enumerate(obras_raw):
        partes_txt = o.get("texto_partes") or [o["texto"]]
        titulos_partes = o.get("partes") or [None] * len(partes_txt)
        trozos, nombres = [], []
        for tt, txt in zip(titulos_partes, partes_txt):
            ts = _trocear(depurar(txt))
            trozos += ts
            nombres += [tt if len(ts) == 1 else f"{tt or ''} ({k + 1}/{len(ts)})".strip() for k in range(len(ts))]
        n_pal = n_frases = dialogo = 0
        conc_obra = Counter()
        lemas_obra, funcion = Counter(), Counter()
        texto_total = "\n".join(trozos)
        for p, trozo in enumerate(trozos):
            lineas = trozo.split("\n")
            for l, palabras in enumerate(_analizar_lineas(lineas)):
                vistos_linea = set()
                for w, ms in palabras:
                    n_pal += 1
                    if w not in morf:
                        morf[w] = "+".join(f"{f}/{t}" for f, t in ms)
                    for f, t in ms:
                        le, tb = lema(f, t), t.split("-")[0]
                        if tb in GLOSABLES:
                            frec_lema[le] += 1
                            frec_tag[le][tb] += 1
                        if tb in CONTENIDO and len(le) > 1:
                            lemas_obra[le] += 1
                            conc_total[le] += 1
                            # hasta 3 apariciones por obra, para que la muestra recorra todo el corpus
                            if le not in vistos_linea and conc_obra[le] < 3:
                                conc[le].append([i, p, l])
                                conc_obra[le] += 1
                            vistos_linea.add(le)
                        if tb == "NNP":
                            nnp[le] += 1
                        if tb in FUNCION:
                            funcion[f + "/" + tb] += 1
            n_frases += len([s for s in re.split(r"(?<=[.?!。])\s+|\n", trozo) if s.strip()])
            dialogo += sum(len(x) for x in re.findall(r"[\"“「『][^\"”」』]{1,400}[\"”」』]", trozo))
            pieza = {"lineas": lineas}
            if p == 0:
                pieza["partes"] = nombres if len(trozos) > 1 else None
                tr = trad.get(o["id"])
                if tr:
                    no_vacias = [k for k, ln in enumerate(lineas) if ln.strip()]
                    pieza["traduccion"] = {str(k): v for k, v in zip(no_vacias, tr)}
                if o.get("texto_original"):
                    pieza["original"] = o["texto_original"]
                pieza["notas"] = [{"t": t, "es": es, "en": en} for t, es, en in contexto.NOTAS.get(o["id"], [])]
            _guardar(f"texto/{i}-{p}.json", pieza)
        hanja, hangul = len(RX_HANJA.findall(texto_total)), len(RX_HANGUL.findall(texto_total))
        tot_cont = sum(lemas_obra.values())
        stats = {"palabras": n_pal, "frases": n_frases, "ppf": round(n_pal / max(1, n_frases), 1),
                 "div": round(len(lemas_obra) / max(1, math.sqrt(tot_cont)), 2),
                 "hanja": round(100 * hanja / max(1, hanja + hangul), 1),
                 "dial": round(100 * dialogo / max(1, len(texto_total)), 1),
                 "arcaico": bool(RX_ARCAICO.search(texto_total))}
        rasgos[o["id"]] = {"funcion": funcion, "lemas": lemas_obra.most_common(300), "palabras": n_pal, "autor": o["autor"],
                           "moderno": o.get("epoca", "moderno") == "moderno" and not o.get("hanmun")}
        hanzi.update(RX_HANJA.findall(texto_total))
        t_es, t_en = contexto.TITULOS.get(o["id"], ("", ""))
        catalogo.append({"id": o["id"], "i": i, "t": o["titulo"], "es": t_es, "en": t_en, "a": o["autor"],
                         "g": o["genero"], "y": o["anio"], "c": o.get("coleccion"), "np": len(trozos),
                         "s": stats, "tr": o["id"] in trad, "og": bool(o.get("texto_original")),
                         "src": o["fuente"], "lic": o["licencia"], "ep": o.get("epoca", "moderno"), "hm": bool(o.get("hanmun")),
                         "sg": contexto.forma_clasica(o.get("seccion"), o["genero"]) if o.get("epoca") == "clasico" else None})
        if i % 200 == 0:
            print(f"  {i}/{len(obras_raw)} obras analizadas", flush=True)

    aut_ws = {a["ko"]: a for a in json.loads((DATOS / "autores_wikisource.json").read_text())}
    # Estilo: obras con texto suficiente (los poemas breves dan proporciones inestables) y autores agregados.
    # (solo obras modernas: la ortografía de época y el chino clásico no tienen las mismas partículas)
    estilo = mapa_estilo({k: v for k, v in rasgos.items() if v["palabras"] >= 400 and v["moderno"]})
    df = Counter()
    for v in rasgos.values():
        df.update(l for l, _ in v["lemas"])
    n = len(rasgos)
    por_autor = defaultdict(lambda: {"funcion": Counter(), "palabras": 0})
    for v in rasgos.values():
        if not v["moderno"]:
            continue
        por_autor[v["autor"]]["funcion"].update(v["funcion"])
        por_autor[v["autor"]]["palabras"] += v["palabras"]
    estilo_aut = mapa_estilo({a: v for a, v in por_autor.items() if v["palabras"] >= 1500})
    for c in catalogo:
        v = rasgos[c["id"]]
        tot = sum(x for _, x in v["lemas"]) or 1
        esc = sorted(((l, x / tot * math.log((n + 1) / (df[l] + 0.5))) for l, x in v["lemas"] if x >= 2), key=lambda z: -z[1])
        c["d"] = [l for l, _ in esc[:8]]
        c["e"] = estilo.get(c["id"])
        c["p"] = _periodo(c["y"])
        if c["p"] is None:  # sin año: periodo aproximado según las fechas del autor (marcado con «pa»)
            a = aut_ws.get(c["a"], {})
            medio = ((a.get("nac") or a.get("muerte") - 40) + 35) if (a.get("nac") or a.get("muerte")) else None
            if medio:
                c["p"], c["pa"] = _periodo(min(medio, a.get("muerte") or medio)), True
            elif c.get("sg") in ("hyangga", "sogyo"):  # la propia forma fecha la obra
                c["p"], c["pa"] = {"hyangga": "silla", "sogyo": "goryeo"}[c["sg"]], True

    # Lugares: el nombre al principio de una palabra y seguido de fin de palabra o de una partícula
    # (así 「간도」 no cuenta dentro de 「시간도」 ni 「경주」 dentro de 「경주하다」).
    textos = {o["id"]: "\n".join(o.get("texto_partes") or [o["texto"]]) for o in obras_raw}
    sufijos = "(?=[^가-힣]|$|에서|에게|으로|로|에|의|은|는|이|가|을|를|과|와|도|까지|부터|서|역|성|읍|땅|행|길|사람|으론|이나|만)"
    lugares = []
    for lg in lugares_cur:
        rx = re.compile(r"(?<![가-힣])" + re.escape(lg["ko"]) + sufijos)
        menc = {oid: n for oid, tx in textos.items() if lg["ko"] in tx and (n := len(rx.findall(tx)))}
        if menc:
            lugares.append({**lg, "menciones": menc})
    por_obra_lug = defaultdict(list)
    for lg in lugares:
        for oid in lg["menciones"]:
            por_obra_lug[oid].append(lg["ko"])
    for c in catalogo:
        c["L"] = por_obra_lug.get(c["id"], [])
    (DATOS / "nnp_corpus.json").write_text(json.dumps(nnp.most_common(3000), ensure_ascii=False))

    # Fragmentos de análisis morfológico, glosario y concordancias.
    frag = defaultdict(dict)
    for w, a in morf.items():
        frag[clave(w)][w] = a
    for k, d in frag.items():
        _guardar(f"morf/{k}.json", d)
    glos_p = DATOS / "glosario.json"
    glos = json.loads(glos_p.read_text()) if glos_p.exists() else {}
    frag = defaultdict(dict)
    for le, f in frec_lema.items():
        g = {k: v for k, v in glos.get(le, {}).items() if k != "f"}
        g["f"] = f
        frag[clave(le)][le] = g
    for k, d in frag.items():
        _guardar(f"glosa/{k}.json", d)
    frag = defaultdict(dict)
    for le, occ in conc.items():
        if len(occ) > MAX_CONC:  # muestra repartida por todo el corpus, no solo las primeras obras
            paso = len(occ) / MAX_CONC
            occ = [occ[int(k * paso)] for k in range(MAX_CONC)]
        frag[clave(le)][le] = [conc_total[le], occ]
    for k, d in frag.items():
        _guardar(f"conc/{k}.json", d)
    _guardar("hanja.json", _lecturas_hanja(hanzi))
    (DATOS / "lemas_corpus.json").write_text(json.dumps({le: [f, frec_tag[le].most_common(1)[0][0]] for le, f in frec_lema.items()}, ensure_ascii=False))

    # Autores, red y contexto.
    aut_ws = {a["ko"]: a for a in json.loads((DATOS / "autores_wikisource.json").read_text())}
    p_wd = DATOS / "autores_wikidata.json"
    aut_wd = json.loads(p_wd.read_text()) if p_wd.exists() else {}
    autores = []
    for ko, a in sorted(aut_ws.items(), key=lambda x: (x[1]["nac"] or 9999, x[0])):
        wd, man = aut_wd.get(ko, {}), NACIMIENTO.get(ko)
        coord = [man[2], man[3]] if man else wd.get("coord")
        nota = contexto.AUTORES_NOTA.get(ko)
        autores.append({"ko": ko, "es": nombre_es(ko), "hanja": a["hanja"], "nac": a["nac"], "muerte": a["muerte"],
                        "coord": coord, "nac_lugar": man[1] if man else wd.get("lugar_nac"),
                        "nac_fuente": "revisión manual" if man else ("Wikidata" if coord else None),
                        "wikidata": wd.get("wikidata"), "desc_ko": a["descripcion"],
                        "nota_es": nota[0] if nota else "", "nota_en": nota[1] if nota else "",
                        "nota_ko": nota[2] if nota else a["descripcion"],
                        "ep": a.get("epoca", "moderno"), "dp": a.get("dominio_publico", "si"),
                        "obras": [c["i"] for c in catalogo if c["a"] == ko]})
    _guardar("autores.json", autores)
    en_corpus = set(aut_ws)
    aristas, nodos_g = [], []
    for g in contexto.GRUPOS:
        miembros = [m for m in g["miembros"] if m in en_corpus]
        if miembros:
            nodos_g.append({k: g[k] for k in ("id", "tipo", "es", "en", "ko", "anio", "nota_es", "nota_en", "nota_ko")})
            aristas += [{"a": m, "b": g["id"]} for m in miembros]
    for ko, e in ESCUELAS.items():
        miembros = [m for m in e["miembros"] if m in en_corpus]
        if len(miembros) >= 2:
            nodos_g.append({"id": ko, "tipo": "escuela", "es": e["es"], "en": e["en"], "ko": ko})
            aristas += [{"a": m, "b": ko} for m in miembros]
    conectados = {x["a"] for x in aristas}
    nodos = [{"id": a["ko"], "tipo": "autor", "es": a["es"], "en": a["es"], "ko": a["ko"]} for a in autores if a["ko"] in conectados]
    _guardar("red.json", {"nodos": nodos + nodos_g, "aristas": aristas})
    _guardar("periodos.json", contexto.PERIODOS)
    _guardar("formas_clasicas.json", contexto.FORMAS_CLASICAS)
    _guardar("obras.json", catalogo)
    _guardar("lugares.json", lugares)
    _guardar("estilo_autores.json", {a: {"e": xy, "palabras": por_autor[a]["palabras"]} for a, xy in estilo_aut.items()})
    p = DATOS / "traducciones_es.json"
    _guardar("traducciones_es.json", json.loads(p.read_text()) if p.exists() else {"pendiente": True, "registros": []})
    _guardar("resumen.json", {"obras": len(catalogo), "autores": len(autores), "lugares": len(lugares),
                              "palabras": sum(c["s"]["palabras"] for c in catalogo), "lemas": len(frec_lema),
                              "glosados": sum(1 for le in frec_lema if glos.get(le, {}).get("es") or glos.get(le, {}).get("en")),
                              "generos": dict(Counter(c["g"] for c in catalogo)), "traducidas": sum(c["tr"] for c in catalogo),
                              "con_anio": sum(1 for c in catalogo if c["y"])})
    print(f"{len(catalogo)} obras, {len(autores)} autores, {len(lugares)} lugares, {len(morf)} palabras distintas, {len(frec_lema)} lemas → {SALIDA}")


if __name__ == "__main__":
    construir()
