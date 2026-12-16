"""Catálogo de literatura coreana traducida al español, desde la API abierta del LTI Korea.

Fuente: 한국문학번역원 (Literature Translation Institute of Korea), "한국문학 번역출간도서정보",
API pública listada en data.go.kr (dataset 3043698). Licencia: Korea Open Government License
(atribución, sin uso comercial, sin modificación del dato fuente).

Este script lo ejecuta una persona en su computadora (el sitio del LTI no admite agentes de IA):

    python -m atlas.traducciones_lti            # descarga todo y filtra español
    python -m atlas.traducciones_lti --muestra  # solo las primeras páginas, para probar

Genera datos/traducciones_es.json, que después usa `python -m atlas.construir`.
"""
from __future__ import annotations

import argparse
import json
import re
import time
from pathlib import Path

import httpx

URL = "https://library.ltikorea.or.kr/api/open/bibliography"
SALIDA = Path("datos/traducciones_es.json")
CAMPOS = ["nid", "title", "subtitle", "originalTitle", "authorKor", "author", "translator", "publisher",
          "publishedYear", "country", "language", "classification", "classificationList", "isbn", "series", "url"]


def es_espanol(r: dict) -> bool:
    return bool(re.search(r"spanish|español|espanol", str(r.get("language", "")), re.I))


def descargar(por_pagina: int = 100, max_paginas: int | None = None, pausa: float = 1.0) -> list[dict]:
    out, pagina = [], 1
    with httpx.Client(timeout=60, headers={"User-Agent": "atlas-literatura-coreana (investigación académica)"}) as c:
        while True:
            r = c.get(URL, params={"page": pagina, "items_per_page": por_pagina})
            r.raise_for_status()
            d = r.json()
            items = d if isinstance(d, list) else next((v for v in d.values() if isinstance(v, list)), [])
            if not items:
                break
            es = [{k: x.get(k) for k in CAMPOS} for x in items if es_espanol(x)]
            out += es
            print(f"página {pagina}: {len(items)} registros, {len(es)} en español (total {len(out)})", flush=True)
            pagina += 1
            if max_paginas and pagina > max_paginas:
                break
            time.sleep(pausa)
    return out


def main():
    a = argparse.ArgumentParser()
    a.add_argument("--muestra", action="store_true")
    x = a.parse_args()
    datos = descargar(max_paginas=3 if x.muestra else None)
    SALIDA.parent.mkdir(parents=True, exist_ok=True)
    SALIDA.write_text(json.dumps({"fuente": "LTI Korea, API 한국문학 번역출간도서정보 (data.go.kr 3043698)",
                                  "licencia": "Korea Open Government License: atribución, sin uso comercial",
                                  "descargado": time.strftime("%Y-%m-%d"), "registros": datos},
                                 ensure_ascii=False, indent=1))
    print(f"{len(datos)} traducciones al español en {SALIDA}")


if __name__ == "__main__":
    main()
