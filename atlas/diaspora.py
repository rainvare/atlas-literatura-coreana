"""Escritores de la diáspora coreana: autores coreanos o de ascendencia coreana que escriben en otras lenguas
o fuera de la península (migración, exilio, adopción internacional, segunda generación y siguientes).

Datos de revisión manual (fechas, obras y premios comprobados en enciclopedias y editoriales). Las notas son
redacción propia. Los libros en español se toman del catálogo del Atlas (LTI Korea) cuando coincide el nombre.
Salida: docs/datos/diaspora.json
"""
import json
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
DOCS = RAIZ / "docs" / "datos"

# código: (nombre en español, ciudad de referencia, latitud, longitud, región)
PAISES = {
    "JP": ("Japón", "Osaka", 34.69, 135.50, "asia"),
    "CN": ("China (Yanbian)", "Yanji", 42.90, 129.51, "asia"),
    "SU": ("Rusia y Asia Central", "Almaty", 43.24, 76.95, "ex_urss"),
    "US": ("Estados Unidos", "Nueva York", 40.71, -74.0, "america"),
    "CA": ("Canadá", "Toronto", 43.65, -79.38, "america"),
    "DE": ("Alemania", "Múnich", 48.14, 11.58, "europa"),
    "AT": ("Austria", "Viena", 48.21, 16.37, "europa"),
    "CH": ("Suiza", "Berna", 46.95, 7.45, "europa"),
    "BE": ("Bélgica", "Bruselas", 50.85, 4.35, "europa"),
    "SE": ("Suecia", "Estocolmo", 59.33, 18.07, "europa"),
    "DK": ("Dinamarca", "Copenhague", 55.68, 12.57, "europa"),
}

D = [
    # Japón (zainichi)
    dict(es="Kim Dal-su", ko="김달수", v="1919–1997", pais="JP", lengua="japonés", perfil="migracion", obra="Genkainada (El estrecho de Genkai)", anio=1954, g="narrativa",
         nota="De la primera generación zainichi: llegó a Japón de niño y escribió sobre la vida de los coreanos bajo la colonia y en la posguerra."),
    dict(es="Kim Sok-pom", ko="김석범", v="1925–", pais="JP", lengua="japonés", perfil="segunda", obra="Kazantō (La isla del volcán)", anio=1997, g="narrativa",
         nota="Nacido en Osaka de padres de Jeju, dedicó la obra de su vida a la masacre del 3 de abril (4·3) en la isla."),
    dict(es="Kim Si-jong", ko="김시종", v="1929–", pais="JP", lengua="japonés", perfil="exilio", obra="Chiheisen (Horizonte)", anio=1955, g="poesía",
         nota="Huyó de Jeju a Osaka tras el 4·3 y escribió una poesía en japonés que discute con la propia lengua del colonizador."),
    dict(es="Lee Hoesung", ko="이회성", v="1935–2025", pais="JP", lengua="japonés", perfil="segunda", obra="Kinuta o utsu onna (La mujer que batanaba la ropa)", anio=1972, g="narrativa",
         nota="Nacido en Sajalín, fue el primer autor de origen coreano en ganar el premio Akutagawa (1972)."),
    dict(es="Yi Yang-ji", ko="이양지", v="1955–1992", pais="JP", lengua="japonés", perfil="segunda", obra="Yuhi", anio=1988, g="narrativa",
         nota="Su relato sobre una joven zainichi que estudia en Seúl y no encuentra lugar en ninguna de las dos lenguas ganó el Akutagawa."),
    dict(es="Gen Getsu", ko="현월", v="1965–", pais="JP", lengua="japonés", perfil="segunda", obra="Kage no sumika (Donde habitan las sombras)", anio=1999, g="narrativa",
         nota="Retrata un barrio coreano de Osaka cerrado sobre sí mismo; ganó el premio Akutagawa."),
    dict(es="Yu Miri", ko="유미리", v="1968–", pais="JP", lengua="japonés", perfil="segunda", obra="Tokio, estación de Ueno", anio=2014, g="narrativa",
         nota="Dramaturga y novelista; ganó el Akutagawa con Kazoku shinema (1996) y el National Book Award de traducción con Tokio, estación de Ueno."),
    dict(es="Kazuki Kaneshiro", ko="", v="1968–", pais="JP", lengua="japonés", perfil="segunda", obra="GO", anio=2000, g="narrativa",
         nota="Novela juvenil y desenfadada sobre un estudiante zainichi; ganó el premio Naoki y fue llevada al cine."),
    # China
    dict(es="Kim Hak-cheol", ko="김학철", v="1916–2001", pais="CN", lengua="coreano", perfil="exilio", obra="Gyeokjeong sidae (Tiempos de pasión)", anio=1986, g="narrativa",
         nota="Combatiente de la independencia en China, se quedó en Yanbian y escribió en coreano para la comunidad joseonjok."),
    # Ex URSS (koryo-saram)
    dict(es="Cho Myung-hee", ko="조명희", v="1894–1938", pais="SU", lengua="coreano", perfil="exilio", obra="Nakdonggang (El río Nakdong)", anio=1927, g="narrativa",
         nota="Escritor proletario de la KAPF que cruzó a la Unión Soviética en 1928; fundó allí la literatura coreana soviética y murió en las purgas."),
    dict(es="Anatoli Kim", ko="아나톨리 김", v="1939–", pais="SU", lengua="ruso", perfil="segunda", obra="Belka (La ardilla)", anio=1984, g="narrativa",
         nota="Nieto de inmigrantes coreanos del Extremo Oriente ruso, es una de las voces mayores de la prosa rusa de su generación."),
    dict(es="Lavrenti Son", ko="", v="1941–", pais="SU", lengua="ruso", perfil="segunda", obra="Memoria (pieza teatral)", anio=1997, g="teatro",
         nota="Dramaturgo, cuentista y documentalista koryo-saram; el Teatro Coreano de Kazajistán estrenó esta pieza en 1997."),
    # Estados Unidos y Canadá
    dict(es="Younghill Kang", ko="강용흘", v="1898–1972", pais="US", lengua="inglés", perfil="exilio", obra="The Grass Roof (El techo de paja)", anio=1931, g="narrativa",
         nota="Autobiografía novelada que llevó al inglés la Corea de la anexión; es la piedra fundacional de la literatura coreano-estadounidense."),
    dict(es="Richard E. Kim", ko="김은국", v="1932–2009", pais="US", lengua="inglés", perfil="migracion", obra="The Martyred (Los mártires)", anio=1964, g="narrativa",
         nota="Veterano de la guerra de Corea, escribió en inglés una novela moral sobre unos pastores ejecutados en Pyongyang."),
    dict(es="Kim Ronyoung", ko="김난영", v="1926–1987", pais="US", lengua="inglés", perfil="segunda", obra="Clay Walls (Muros de barro)", anio=1986, g="narrativa",
         nota="Hija de inmigrantes en Los Ángeles, narró la vida de una familia coreana en la California de entreguerras."),
    dict(es="Theresa Hak Kyung Cha", ko="차학경", v="1951–1982", pais="US", lengua="inglés y francés", perfil="migracion", obra="Dictee", anio=1982, g="ensayo",
         nota="Libro experimental que mezcla lenguas, fotos y documentos para pensar la memoria colonial y la de su madre en Manchuria."),
    dict(es="Myung Mi Kim", ko="김명미", v="1957–", pais="US", lengua="inglés", perfil="migracion", obra="Under Flag", anio=1991, g="poesía",
         nota="Poesía de la lengua quebrada: el inglés aprendido, el coreano perdido y la guerra como fondo."),
    dict(es="Don Mee Choi", ko="최돈미", v="1962–", pais="US", lengua="inglés", perfil="migracion", obra="DMZ Colony", anio=2020, g="poesía",
         nota="Poeta y traductora de Kim Hyesoon; ganó el National Book Award de poesía con un libro sobre la división y la violencia de Estado."),
    dict(es="Chang-rae Lee", ko="이창래", v="1965–", pais="US", lengua="inglés", perfil="migracion", obra="Native Speaker (Hablante nativo)", anio=1995, g="narrativa",
         nota="Novela de espionaje y de identidad sobre un hijo de inmigrantes en Nueva York; abrió una generación de narradores coreano-estadounidenses."),
    dict(es="Nora Okja Keller", ko="", v="1965–", pais="US", lengua="inglés", perfil="ascendencia", obra="Comfort Woman (Mujer de solaz)", anio=1997, g="narrativa",
         nota="Nacida en Seúl de madre coreana, contó en Hawái la historia de una superviviente de la esclavitud sexual del ejército japonés."),
    dict(es="Min Jin Lee", ko="이민진", v="1968–", pais="US", lengua="inglés", perfil="migracion", obra="Pachinko", anio=2017, g="narrativa",
         nota="Saga de cuatro generaciones de una familia coreana en Japón; une la diáspora estadounidense con la zainichi."),
    dict(es="Susan Choi", ko="", v="1969–", pais="US", lengua="inglés", perfil="ascendencia", obra="Trust Exercise (Ejercicio de confianza)", anio=2019, g="narrativa",
         nota="Hija de padre coreano; ganó el National Book Award con una novela sobre un colegio de artes escénicas."),
    dict(es="Jane Jeong Trenka", ko="", v="1972–", pais="US", lengua="inglés", perfil="adopcion", obra="The Language of Blood (El idioma de la sangre)", anio=2003, g="ensayo",
         nota="Memorias de una adoptada coreana criada en Minnesota; luego volvió a Seúl y militó por los derechos de los adoptados."),
    dict(es="Cathy Park Hong", ko="", v="1976–", pais="US", lengua="inglés", perfil="segunda", obra="Minor Feelings (Sentimientos menores)", anio=2020, g="ensayo",
         nota="Ensayos sobre la experiencia asiático-estadounidense, el racismo cotidiano y la vergüenza heredada."),
    dict(es="Michelle Zauner", ko="", v="1989–", pais="US", lengua="inglés", perfil="ascendencia", obra="Crying in H Mart (Lágrimas en H Mart)", anio=2021, g="ensayo",
         nota="Memorias de duelo por su madre coreana contadas a través de la cocina; ella es también la música de Japanese Breakfast."),
    dict(es="Ins Choi", ko="", v="", pais="CA", lengua="inglés", perfil="migracion", obra="Kim's Convenience", anio=2011, g="teatro",
         nota="Comedia sobre una familia coreana dueña de un almacén en Toronto; pasó del teatro a una serie de televisión."),
    # Europa
    dict(es="Mirok Li", ko="이미륵", v="1899–1950", pais="DE", lengua="alemán", perfil="exilio", obra="Der Yalu fließt (El Yalu fluye)", anio=1946, g="narrativa",
         nota="Huyó tras el Movimiento del 1 de Marzo de 1919 y escribió en alemán sus recuerdos de infancia en Corea; el libro entró en los programas escolares alemanes."),
    dict(es="Anna Kim", ko="", v="1977–", pais="AT", lengua="alemán", perfil="migracion", obra="Die gefrorene Zeit (El tiempo congelado)", anio=2008, g="narrativa",
         nota="Nacida en Daejeon y criada en Alemania y Viena; ganó el Premio de Literatura de la Unión Europea (2012)."),
    dict(es="Elisa Shua Dusapin", ko="엘리자 수아 뒤사팽", v="1992–", pais="CH", lengua="francés", perfil="ascendencia", obra="Hiver à Sokcho (Un invierno en Sokcho)", anio=2016, g="narrativa",
         nota="De padre francés y madre coreana, criada entre París, Seúl y Suiza; su primera novela ganó el National Book Award de traducción (2021). En español: Un invierno en Sokcho (2018)."),
    dict(es="Jung", ko="전정식", v="1965–", pais="BE", lengua="francés", perfil="adopcion", obra="Couleur de peau: miel (Color de piel: miel)", anio=2007, g="cómic",
         nota="Historietista adoptado en Bélgica a los cinco años; su novela gráfica autobiográfica se convirtió también en película."),
    dict(es="Astrid Trotzig", ko="", v="1970–", pais="SE", lengua="sueco", perfil="adopcion", obra="Blod är tjockare än vatten (La sangre es más espesa que el agua)", anio=1996, g="ensayo",
         nota="Adoptada en Suecia de bebé; su libro sobre el viaje de regreso a Corea abrió la literatura sueca de la adopción."),
    dict(es="Lisa Wool-Rim Sjöblom", ko="", v="", pais="SE", lengua="sueco", perfil="adopcion", obra="Palimpsest (Palimpsesto)", anio=2016, g="cómic",
         nota="Nacida en Busan y adoptada a los dos años; su novela gráfica documenta la búsqueda de sus orígenes y las mentiras del sistema de adopción."),
    dict(es="Patrik Lundberg", ko="", v="1983–", pais="SE", lengua="sueco", perfil="adopcion", obra="Gul utanpå (Amarillo por fuera)", anio=None, g="ensayo",
         nota="Periodista adoptado; sus memorias piensan la pertenencia y el racismo en Suecia."),
    dict(es="Maja Lee Langvad", ko="마야 리 랑그바드", v="1980–", pais="DK", lengua="danés", perfil="adopcion", obra="Hun er vred (Ella está enojada)", anio=2014, g="poesía",
         nota="Nacida en Seúl y adoptada a los tres meses; su libro en frases breves acusa a la industria de la adopción. Tradujo al danés a Kim Hyesoon."),
]


def construir():
    tr = json.loads((DOCS / "traducciones_es.json").read_text()).get("registros", [])
    for d in D:
        n = d["es"].lower()
        d["en_es"] = [{"titulo": r["titulo"], "anio": r.get("anio"), "editorial": r.get("editorial"), "url": r.get("url")}
                      for r in tr if n in [x.strip().lower() for x in (r.get("autor") or "").split(",")]]
        nombre = PAISES[d["pais"]]
        d["pais_es"], d["region"] = nombre[0], nombre[4]
    salida = {"paises": {k: {"es": v[0], "ciudad": v[1], "lat": v[2], "lon": v[3], "region": v[4]} for k, v in PAISES.items()}, "autores": D}
    (DOCS / "diaspora.json").write_text(json.dumps(salida, ensure_ascii=False, separators=(",", ":")))
    print(len(D), "autores de la diáspora;", sum(1 for d in D if d["en_es"]), "con libros en español en el catálogo")


if __name__ == "__main__":
    construir()
