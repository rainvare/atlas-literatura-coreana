"""Limpia el catálogo de traducciones al español de LTI Korea.

Toma el CSV o el JSON que genera notebooks/catalogo_lti.ipynb y escribe
datos/traducciones_es.json con países en español, editoriales unificadas,
traductores separados, un género simplificado y la marca de los autores
que también están en el corpus del Atlas.

    python -m atlas.traducciones_limpiar ruta/traducciones_es.csv
"""
import csv
import html
import json
import re
import sys
import time
import unicodedata
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
SALIDA = RAIZ / "datos" / "traducciones_es.json"

PAISES = {
    "SPAIN": "España", "MEXICO": "México", "ARGENTINA": "Argentina", "PERU": "Perú", "COLOMBIA": "Colombia",
    "CHILE": "Chile", "SOUTH KOREA": "Corea del Sur", "KOREA": "Corea del Sur", "COSTA RICA": "Costa Rica",
    "VENEZUELA": "Venezuela", "URUGUAY": "Uruguay", "CUBA": "Cuba", "ECUADOR": "Ecuador", "BOLIVIA": "Bolivia",
    "PARAGUAY": "Paraguay", "GUATEMALA": "Guatemala", "DOMINICAN REPUBLIC": "Rep. Dominicana", "PUERTO RICO": "Puerto Rico",
    "USA": "Estados Unidos", "UNITED STATES": "Estados Unidos", "ITALY": "Italia",
}

# Variantes de una misma editorial en el catálogo -> nombre unificado.
EDITORIALES = {
    "verbum": "Verbum", "editorial verbum": "Verbum", "verbum editorial": "Verbum",
    "bajolaluna": "Bajo la Luna", "bajo la luna": "Bajo la Luna",
    "ermitano": "Ediciones del Ermitaño", "ediciones del ermitano": "Ediciones del Ermitaño",
    "bonobos": "Bonobos", "bonobos editores": "Bonobos",
    "barbara fiore d.l": "Barbara Fiore", "barbara fiore editora": "Barbara Fiore",
    "debolsillo": "Debolsillo", "duomo nefelibata": "Duomo", "duomo ediciones": "Duomo",
    "fiordo": "Fiordo", "fiordo editorial": "Fiordo", "godall": "Godall", "godall edicions": "Godall",
    "gran travesia": "Océano Gran Travesía", "oceano gran travesia": "Océano Gran Travesía", "oceano travesia": "Océano Gran Travesía",
    "oceano": "Océano", "oceano ; oceano de mexico": "Océano", "editorial oceano de mexico": "Océano",
    "hiperion": "Hiperión", "huerga y fierro": "Huerga y Fierro", "huerga y fierro editores": "Huerga y Fierro",
    "maeva": "Maeva", "maeva ediciones": "Maeva", "minotauro": "Minotauro", "norma": "Norma", "norma editorial": "Norma",
    "plaza & janes": "Plaza & Janés", "temas de hoy": "Temas de Hoy", "ediciones temas de hoy": "Temas de Hoy",
    "telurica": "Telúrica", "editorial telurica": "Telúrica", "linteo poesia": "Linteo", "ediciones linteo": "Linteo",
    "ponent mon": "Ponent Mon", "ponent mon comics": "Ponent Mon",
    "universidad complutense madrid": "Universidad Complutense de Madrid", "universidad complutense de madrid": "Universidad Complutense de Madrid",
    "editorial complutense": "Universidad Complutense de Madrid",
    "universidad de malaga": "Universidad de Málaga", "uma editorial": "Universidad de Málaga",
    "servicio de publicaciones,universidad de malaga": "Universidad de Málaga",
    "el colegio de mexico": "El Colegio de México", "el colegio de mexico,korea literature translation": "El Colegio de México",
    "editorial diana": "Diana", "diana editorial": "Diana", "grijalbo narrativa": "Grijalbo",
    "alianza d.l.": "Alianza Editorial", "seix barral mexico": "Seix Barral", "planeta mexico": "Planeta",
    "penguin random house grupo": "Penguin Random House", "penguin randomhouse": "Penguin Random House", "random house": "Penguin Random House",
    "literatura random house": "Literatura Random House", "reservoir books / penguin random house grupo edito": "Reservoir Books",
    "imprenta de la academia de estudios coreanos": "Academia de Estudios Coreanos", "lib ros de la ballena": "Libros de la Ballena",
    "화랑": "Hwarang Editorial", "라스 아푸에라스": "Las Afueras", "cielo electrico": "Cielo Eléctrico", "catedra": "Cátedra",
    "lumen": "Lumen", "aguilar": "Aguilar", "alberdania": "Alberdania", "aldus": "Aldus", "alpha decay": "Alpha Decay",
    "caleidoscopio": "Caleidoscopio", "oceano de mexico": "Océano", "rata": "Rata", "rialp": "Rialp", "panorama": "Panorama",
    "tendencias": "Tendencias", "tengu ediciones": "Tengu Ediciones", "vr europa": "VR Europa", "rio subterraneo": "Río Subterráneo",
    "pontificia universidad catolica del peru": "Pontificia Universidad Católica del Perú", "universidad de ulsan": "Universidad de Ulsan",
    "la esfera de los libros": "La Esfera de los Libros", "ediciones del oriente y del mediterraneo": "Ediciones del Oriente y del Mediterráneo",
    "obranegra": "Obranegra",
}


def _clave(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode() or s
    return re.sub(r"\s+", " ", s.lower()).strip()


def editorial(s):
    s = html.unescape((s or "").strip())
    if not s:
        return ""
    return EDITORIALES.get(_clave(s), EDITORIALES.get(s, s))


def genero(cl, lista):
    t = f"{cl} {lista}".lower()
    if "children" in t or "adolesc" in t:
        return "infantil"
    if "poetry" in t or "poem" in t or "sijo" in t:
        return "poesía"
    if "drama" in t or "play" in t:
        return "teatro"
    if "essay" in t:
        return "ensayo"
    if "literature" in t or "joseon" in t or "goryeo" in t or "fiction" in t or "story" in t or "novel" in t or "century" in t or "sf" in t or "romance" in t or "detective" in t or "1945" in t or "1910" in t:
        return "narrativa"
    return "otros"


# Dominios de editoriales (frente a librerías y tiendas) para clasificar el enlace «source» del catálogo.
DOMINIOS_EDITORIAL = ("verbumeditorial.com", "editorialverbum.es", "penguinlibros.com", "penguinrandomhouse.com", "duomoediciones.com",
    "malastierraseditorial.com", "maeva.es", "edicionesdelermitano.com", "newtoncomptoneditores.com", "alphadecay.org", "edicionesurano.com",
    "letrasdeplata.com", "quaterni.es", "editorialhwarang.com", "planetadelibros.com", "bajolaluna.com", "gallonero.es", "librosdelzorrorojo.com",
    "duermevelaediciones.es", "tenguediciones.com", "normaeditorial.com", "dnxlibros.es", "alianzaeditorial.es", "barbara-fiore.com", "hiperion.com",
    "grantravesia.com", "bonoboseditores.com.mx", "riuma.uma.es", "literaturacoreana.com")
ANTOLOGIAS_UN_COMPILADOR = re.compile(r"canto coreano sijo|cantos cl[aá]sicos de corea|tradici[oó]n oral|mitos coreanos|antolog[ií]a de la poes[ií]a coreana|cuentos y leyendas|obras de mujeres en la dinast", re.I)


def fuente(desc):
    m = re.search(r"(?i)sources? ?:\s*(https?://\S+)", desc or "")
    if not m:
        return None, None
    url = m.group(1).rstrip(".,)")
    dom = re.sub(r"^www\.", "", re.sub(r"^https?://", "", url).split("/")[0])
    return url, ("editorial" if any(dom == d or dom.endswith("." + d) for d in DOMINIOS_EDITORIAL) else "tienda")


def leer(ruta):
    ruta = Path(ruta)
    if ruta.suffix == ".json":
        return json.loads(ruta.read_text())["registros"]
    with ruta.open(encoding="utf-8-sig") as f:
        return list(csv.DictReader(f))


def limpiar(regs, autores_atlas):
    from atlas.editoriales_web import EDITORIALES_WEB
    i18n_p = RAIZ / "datos" / "textos_i18n.json"
    i18n = json.loads(i18n_p.read_text()) if i18n_p.exists() else {}
    desc_propias = json.loads((RAIZ / "datos" / "traducciones_descripciones.json").read_text()) if (RAIZ / "datos" / "traducciones_descripciones.json").exists() else {}
    salida = []
    for r in regs:
        v = lambda k: html.unescape(str(r.get(k) or "").strip())
        anio = re.match(r"\d{4}", v("publishedYear"))
        trad = [t.strip() for t in re.split(r"[,;/]| y ", v("translator")) if t.strip()]
        ko = v("authorKor")
        salida.append({
            "id": v("nid"), "titulo": v("title"), "subtitulo": v("subtitle"), "original": v("originalTitle"),
            "autor": v("author"), "autor_ko": ko, "traductores": trad, "editorial": editorial(v("publisher")),
            "pais": PAISES.get(v("country").upper(), v("country").title()), "anio": int(anio.group()) if anio else None,
            "genero": genero(v("classification"), v("classificationList")), "isbn": v("isbn"), "url": v("url"),
            "en_atlas": ko in autores_atlas,
            "desc": desc_propias.get(v("nid"), ""),
            **{f"desc_{l}": i18n[l]["desc"].get(v("nid"), "") for l in i18n},
            "antologia": "," in ko or bool(ANTOLOGIAS_UN_COMPILADOR.search(v("title"))),
        })
        url_f, tipo_f = fuente(r.get("description") or "")
        ed = salida[-1]["editorial"]
        salida[-1].update({"fuente_url": url_f, "fuente_tipo": tipo_f, "editorial_web": EDITORIALES_WEB.get(ed)})
    salida.sort(key=lambda x: (-(x["anio"] or 0), x["titulo"]))
    return salida


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    autores = {a["ko"] for a in json.loads((RAIZ / "docs" / "datos" / "autores.json").read_text())}
    regs = limpiar(leer(sys.argv[1]), autores)
    datos = {"fuente": "LTI Korea, catálogo de libros traducidos (Translated Books)",
             "licencia": "Korea Open Government License: atribución, sin uso comercial",
             "descargado": time.strftime("%Y-%m-%d"), "registros": regs}
    SALIDA.parent.mkdir(exist_ok=True)
    SALIDA.write_text(json.dumps(datos, ensure_ascii=False, separators=(",", ":")))
    print(f"{len(regs)} títulos, {sum(r['en_atlas'] for r in regs)} de autores del Atlas -> {SALIDA}")


if __name__ == "__main__":
    main()
