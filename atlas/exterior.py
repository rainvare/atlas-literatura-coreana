"""Literatura coreana fuera de Corea: estudio, exilio, migración y prisión.

Itinerarios curados de autores del corpus que vivieron o escribieron fuera de
la península, las obras del corpus que nombran lugares de fuera y una lista de
referencia de las literaturas de la diáspora posteriores a 1962 (sin textos,
porque siguen protegidos por derechos de autor).

    python -m atlas.exterior
"""
import json
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
DOCS = RAIZ / "docs" / "datos"

# lugar: (nombre en español, lat, lon)
L = {
    "changan": ("Chang'an (Xi'an)", 34.26, 108.94), "yangzhou": ("Yangzhou", 32.39, 119.42),
    "longjing": ("Longjing, Gando", 42.77, 129.42), "tokio": ("Tokio", 35.69, 139.69), "kioto": ("Kioto", 35.01, 135.77),
    "fukuoka": ("Fukuoka", 33.59, 130.40), "sendai": ("Sendai", 38.27, 140.87), "pekin": ("Pekín", 39.90, 116.40),
    "nankin": ("Nankín", 32.06, 118.80), "shanghai": ("Shanghái", 31.23, 121.47), "hangzhou": ("Hangzhou", 30.27, 120.15),
    "lushun": ("Lüshun (Port Arthur)", 38.81, 121.26), "vladivostok": ("Vladivostok", 43.12, 131.89),
    "ussuriisk": ("Ussuriisk", 43.80, 131.95), "omsk": ("Omsk", 54.98, 73.37), "xinjing": ("Xinjing (Changchun)", 43.88, 125.32),
    "yanan": ("Yan'an", 36.59, 109.49), "paris": ("París", 48.86, 2.35), "eeuu": ("Estados Unidos (costa oeste)", 47.6, -122.3),
}

# autor: [(lugar, desde, hasta, motivo, nota)]; motivo: estudio | exilio | migracion | viaje | prision
ITINERARIOS = {
    "최치원": [("changan", 868, 874, "estudio", "Llega a China a los doce años y aprueba el examen imperial de los Tang."),
             ("yangzhou", 879, 884, "estudio", "Secretario de Gao Pian; en China escribe el Gyewon pilgyeong.")],
    "이인직": [("tokio", 1900, 1903, "estudio", "Estudia en Tokio; su sinsoseol Lágrimas de sangre transcurre en parte en Japón y EE. UU.")],
    "신채호": [("vladivostok", 1911, 1913, "exilio", "Tras la anexión parte al exilio en el Lejano Oriente ruso."),
             ("shanghai", 1919, 1919, "exilio", "Participa en el Gobierno Provisional en Shanghái."),
             ("pekin", 1915, 1928, "exilio", "En Pekín escribe historia y ensayo anarquista."),
             ("lushun", 1928, 1936, "prision", "Detenido en 1928, muere en la prisión de Lüshun.")],
    "이광수": [("tokio", 1915, 1919, "estudio", "Estudia en Waseda; escribe Mujeong y redacta la Declaración de Independencia de los estudiantes en Tokio."),
             ("shanghai", 1919, 1921, "exilio", "Edita el periódico del Gobierno Provisional en Shanghái.")],
    "최남선": [("tokio", 1906, 1908, "estudio", "Estudia en Waseda antes de fundar la revista Sonyeon."),
             ("xinjing", 1938, 1943, "migracion", "Profesor en la Universidad Kenkoku de Manchukuo.")],
    "김억": [("tokio", 1913, 1916, "estudio", "Estudia en Keio; desde Tokio traduce el simbolismo francés.")],
    "김동인": [("tokio", 1914, 1919, "estudio", "En Tokio funda con otros estudiantes la revista Changjo (1919).")],
    "나혜석": [("tokio", 1913, 1918, "estudio", "Estudia pintura en Tokio."),
             ("paris", 1927, 1929, "viaje", "Viaja por Europa y vive en París; lo cuenta en sus crónicas de viaje.")],
    "김명순": [("tokio", 1913, 1917, "estudio", "Estudia en Tokio; primera mujer coreana en publicar narrativa moderna."),
             ("tokio", 1939, 1951, "migracion", "Vuelve a Tokio, donde vive en la pobreza hasta su muerte.")],
    "현진건": [("shanghai", 1918, 1919, "estudio", "Estudia en Shanghái.")],
    "최서해": [("longjing", 1918, 1923, "migracion", "Años de miseria en Gando que alimentan Talchulgi (Relato de una fuga).")],
    "심훈": [("pekin", 1920, 1920, "exilio", "Tras el Movimiento del 1 de Marzo sale hacia China."),
            ("hangzhou", 1921, 1923, "estudio", "Estudia en Hangzhou.")],
    "이상화": [("tokio", 1922, 1923, "estudio", "Estudia en Tokio y vive el gran terremoto de Kanto.")],
    "정지용": [("kioto", 1923, 1929, "estudio", "Estudia literatura inglesa en Doshisha, donde escribe sus primeros poemas.")],
    "이육사": [("tokio", 1924, 1925, "estudio", "Breve estancia de estudios en Japón."),
             ("pekin", 1926, 1927, "exilio", "Primera estancia en Pekín."),
             ("nankin", 1932, 1933, "exilio", "Se forma en la academia militar coreana de Nankín."),
             ("pekin", 1943, 1944, "prision", "Detenido de nuevo, muere en una prisión de Pekín.")],
    "김기림": [("tokio", 1926, 1929, "estudio", "Estudia en Tokio."), ("sendai", 1936, 1939, "estudio", "Estudia literatura inglesa en Sendai.")],
    "임화": [("tokio", 1929, 1931, "estudio", "Vive en Tokio y se vincula a la izquierda literaria.")],
    "강경애": [("longjing", 1931, 1939, "migracion", "Vive en Gando; allí escribe Ingan munje y sus relatos de la frontera.")],
    "이상": [("tokio", 1936, 1937, "viaje", "Viaja a Tokio; detenido allí, muere en 1937.")],
    "김사량": [("tokio", 1936, 1941, "estudio", "Estudia en Tokio y escribe en japonés; Hikari no naka ni es candidata al premio Akutagawa (1940)."),
             ("yanan", 1945, 1945, "exilio", "Escapa hacia Yan'an; lo cuenta en Nomamalli.")],
    "조기천": [("ussuriisk", 1913, 1937, "migracion", "Nace y crece entre los coreanos del Lejano Oriente ruso."),
             ("omsk", 1937, 1945, "migracion", "Estudia en el Instituto Pedagógico de Omsk antes de llegar a Pyongyang en 1945.")],
    "윤동주": [("longjing", 1917, 1938, "migracion", "Nace en Myeongdong, Gando, hijo de una familia migrante."),
             ("tokio", 1942, 1942, "estudio", "Estudia en Rikkyo."), ("kioto", 1942, 1943, "estudio", "Estudia en Doshisha; allí lo detienen."),
             ("fukuoka", 1944, 1945, "prision", "Muere en la prisión de Fukuoka seis meses antes de la liberación.")],
    "박인환": [("eeuu", 1955, 1955, "viaje", "Viaja en barco a Estados Unidos y escribe los poemas de América.")],
}

# Lugares de fuera de la península en lugares.json -> región
REGION = {
    "Japón": "japon", "Tokio": "japon", "Shanghái": "china", "Pekín": "china", "Nankín": "china", "Mukden (Shenyang)": "manchuria",
    "Manchuria": "manchuria", "Manchukuo": "manchuria", "Gando (Jiandao)": "manchuria", "Yanbian": "manchuria", "Harbin": "manchuria",
    "península de Liaodong": "manchuria",
}

# Después de 1962: referencia, sin textos.
DIASPORA = [
    {"ko": "강용흘", "es": "Younghill Kang", "v": "1898–1972", "zona": "eeuu", "lengua": "inglés", "obra": "The Grass Roof (1931)"},
    {"ko": "김학철", "es": "Kim Hak-cheol", "v": "1916–2001", "zona": "china", "lengua": "coreano", "obra": "Gyeokjeong sidae (Tiempos de pasión)"},
    {"ko": "김석범", "es": "Kim Sok-pom", "v": "1925–", "zona": "japon", "lengua": "japonés", "obra": "Kazantō (La isla del volcán), sobre el 4·3 de Jeju"},
    {"ko": "아나톨리 김", "es": "Anatoli Kim", "v": "1939–", "zona": "urss", "lengua": "ruso", "obra": "Belka (La ardilla, 1984)"},
    {"ko": "차학경", "es": "Theresa Hak Kyung Cha", "v": "1951–1982", "zona": "eeuu", "lengua": "inglés", "obra": "Dictee (1982)"},
    {"ko": "이양지", "es": "Yi Yang-ji", "v": "1955–1992", "zona": "japon", "lengua": "japonés", "obra": "Yuhi, premio Akutagawa"},
    {"ko": "이창래", "es": "Chang-rae Lee", "v": "1965–", "zona": "eeuu", "lengua": "inglés", "obra": "Native Speaker (1995)"},
    {"ko": "유미리", "es": "Yu Miri", "v": "1968–", "zona": "japon", "lengua": "japonés", "obra": "Tokio, estación de Ueno"},
    {"ko": "이민진", "es": "Min Jin Lee", "v": "1968–", "zona": "eeuu", "lengua": "inglés", "obra": "Pachinko (2017)"},
]


def construir():
    autores = {a["ko"]: a for a in json.loads((DOCS / "autores.json").read_text())}
    lugares = json.loads((DOCS / "lugares.json").read_text())
    obras = {o["id"]: o for o in json.loads((DOCS / "obras.json").read_text())}
    its = []
    for ko, tramos in ITINERARIOS.items():
        if ko not in autores:
            continue
        its.append({"ko": ko, "tramos": [{"l": L[l][0], "lat": L[l][1], "lon": L[l][2], "d": d, "h": h, "m": m, "n": n} for l, d, h, m, n in tramos]})
    menc = {}
    for l in lugares:
        r = REGION.get(l["es"])
        if not r:
            continue
        for oid, k in l["menciones"].items():
            if oid in obras:
                e = menc.setdefault(oid, {"id": oid, "n": 0, "lugares": {}, "regiones": set()})
                e["n"] += k
                e["lugares"][l["es"]] = e["lugares"].get(l["es"], 0) + k
                e["regiones"].add(r)
    obras_fuera = sorted(({**e, "regiones": sorted(e["regiones"])} for e in menc.values()), key=lambda e: -e["n"])
    salida = {"itinerarios": its, "obras": obras_fuera, "diaspora": DIASPORA}
    (DOCS / "exterior.json").write_text(json.dumps(salida, ensure_ascii=False, separators=(",", ":")))
    print(f"{len(its)} autores con itinerario, {len(obras_fuera)} obras que nombran lugares de fuera")


if __name__ == "__main__":
    construir()
