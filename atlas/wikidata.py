"""Datos de autores y lugares desde Wikidata (CC0)."""
from __future__ import annotations

import time

import httpx

SPARQL = "https://query.wikidata.org/sparql"
UA = "AtlasLitCoreana/0.1 (proyecto academico de humanidades digitales)"
_c = httpx.Client(headers={"User-Agent": UA, "Accept": "application/sparql-results+json"}, timeout=90)


def consulta(q: str) -> list[dict]:
    for i in range(5):
        r = _c.get(SPARQL, params={"query": q})
        if r.status_code == 429:
            time.sleep(20 * (i + 1))
            continue
        r.raise_for_status()
        time.sleep(2)
        return [{k: v["value"] for k, v in b.items()} for b in r.json()["results"]["bindings"]]
    raise RuntimeError("Wikidata no respondió")


def autores(nombres_ko: list[str]) -> list[dict]:
    vals = " ".join(f'"{n}"@ko' for n in nombres_ko)
    q = f"""SELECT ?item ?nombre ?nac ?muerte ?lugarNac ?lugarNacLabel ?coordNac ?mov ?movLabel ?grupo ?grupoLabel
                   ?escuela ?escuelaLabel ?es ?en WHERE {{
      VALUES ?nombre {{ {vals} }}
      ?item rdfs:label ?nombre; wdt:P31 wd:Q5; wdt:P106 ?oc .
      VALUES ?oc {{ wd:Q36180 wd:Q49757 wd:Q6625963 wd:Q4853732 wd:Q482980 wd:Q214917 }}
      OPTIONAL {{ ?item wdt:P569 ?nac }} OPTIONAL {{ ?item wdt:P570 ?muerte }}
      OPTIONAL {{ ?item wdt:P19 ?lugarNac . OPTIONAL {{ ?lugarNac wdt:P625 ?coordNac }} }}
      OPTIONAL {{ ?item wdt:P135 ?mov }} OPTIONAL {{ ?item wdt:P463 ?grupo }} OPTIONAL {{ ?item wdt:P69 ?escuela }}
      OPTIONAL {{ ?item rdfs:label ?es FILTER(lang(?es)="es") }} OPTIONAL {{ ?item rdfs:label ?en FILTER(lang(?en)="en") }}
      SERVICE wikibase:label {{ bd:serviceParam wikibase:language "ko,es,en". }}
    }}"""
    return consulta(q)


def lugares(etiquetas: list[str]) -> list[dict]:
    """Lugares con coordenadas en Asia oriental cuya etiqueta o alias en coreano coincide."""
    vals = " ".join(f'"{n}"@ko' for n in etiquetas)
    q = f"""SELECT ?nombre ?item ?coord ?es ?en (COUNT(?sl) AS ?n) WHERE {{
      VALUES ?nombre {{ {vals} }}
      {{ ?item rdfs:label ?nombre }} UNION {{ ?item skos:altLabel ?nombre }}
      ?item wdt:P625 ?coord .
      FILTER NOT EXISTS {{ ?item wdt:P31 wd:Q5 }}
      OPTIONAL {{ ?item rdfs:label ?es FILTER(lang(?es)="es") }} OPTIONAL {{ ?item rdfs:label ?en FILTER(lang(?en)="en") }}
      OPTIONAL {{ ?sl schema:about ?item }}
    }} GROUP BY ?nombre ?item ?coord ?es ?en"""
    return consulta(q)
