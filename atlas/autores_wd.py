"""Metadatos de los autores del corpus en Wikidata, enlazados por el artículo de Wikipedia en coreano
que cita la propia página de autor de Wikisource (sin ambigüedad de homónimos).

    python -m atlas.autores_wd      # escribe datos/autores_wikidata.json
"""
import json
import re
import sqlite3
from pathlib import Path

from .wikidata import consulta

RAIZ = Path(__file__).resolve().parent.parent


def main():
    db = sqlite3.connect(RAIZ / "datos" / "ws.db")
    autores = json.loads((RAIZ / "datos" / "autores_wikisource.json").read_text())
    articulo = {}
    for a in autores:
        wt = db.execute("select wt from p where t=?", ("저자:" + a["ko"],)).fetchone()[0]
        m = re.search(r"\|\s*위키백과 링크\s*=\s*([^\n|]*)", wt)
        articulo[a["ko"]] = (m.group(1).strip() if m and m.group(1).strip() else a["ko"])
    vals = " ".join(f'"{v}"@ko' for v in set(articulo.values()))
    items = consulta(f"""SELECT ?art ?item WHERE {{ VALUES ?art {{ {vals} }}
      ?s schema:name ?art; schema:isPartOf <https://ko.wikipedia.org/>; schema:about ?item . }}""")
    qid = {f["item"].rsplit("/", 1)[1]: f["art"] for f in items}
    filas = []
    lista = list(qid)
    for i in range(0, len(lista), 25):  # por tandas: la consulta completa supera el tiempo límite
        vs = " ".join("wd:" + q for q in lista[i:i + 25])
        for f in consulta(f"""SELECT ?item ?lugarLabel ?coord ?escuelaLabel ?grupoLabel ?movLabel ?es ?en WHERE {{
          VALUES ?item {{ {vs} }}
          OPTIONAL {{ ?item wdt:P19 ?lugar . OPTIONAL {{ ?lugar wdt:P625 ?coord }} }}
          OPTIONAL {{ ?item wdt:P69 ?escuela }} OPTIONAL {{ ?item wdt:P463 ?grupo }} OPTIONAL {{ ?item wdt:P135 ?mov }}
          OPTIONAL {{ ?item rdfs:label ?es FILTER(lang(?es)="es") }} OPTIONAL {{ ?item rdfs:label ?en FILTER(lang(?en)="en") }}
          SERVICE wikibase:label {{ bd:serviceParam wikibase:language "ko,en". }} }}"""):
            f["art"] = qid[f["item"].rsplit("/", 1)[1]]
            filas.append(f)
    por_art = {}
    for f in filas:
        d = por_art.setdefault(f["art"], {"wikidata": f["item"].rsplit("/", 1)[1], "escuelas": set(), "grupos": set(), "movimientos": set()})
        if "lugarLabel" in f:
            d["lugar_nac"] = f["lugarLabel"]
        if "coord" in f and "coord" not in d:
            lon, lat = map(float, re.findall(r"[-\d.]+", f["coord"]))
            d["coord"] = [round(lat, 4), round(lon, 4)]
        for k, c in (("escuelaLabel", "escuelas"), ("grupoLabel", "grupos"), ("movLabel", "movimientos")):
            if k in f and not re.match(r"Q\d+$", f[k]):
                d[c].add(f[k])
        for k in ("es", "en"):
            if k in f:
                d[k] = f[k]
    out = {}
    for ko, art in articulo.items():
        d = por_art.get(art)
        if d:
            out[ko] = {k: sorted(v) if isinstance(v, set) else v for k, v in d.items()}
    (RAIZ / "datos" / "autores_wikidata.json").write_text(json.dumps(out, ensure_ascii=False, indent=1))
    print(len(out), "de", len(autores), "autores con Wikidata;", sum("coord" in v for v in out.values()), "con lugar de nacimiento")


if __name__ == "__main__":
    main()
