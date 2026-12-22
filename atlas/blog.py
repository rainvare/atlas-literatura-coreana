"""Entradas del blog «Literatura coreana» (literaturacoreana.wordpress.com) enlazadas con el Atlas.

Solo título, fecha y enlace, tomados de la API pública de WordPress; la relación con
autores y obras está curada a mano.

    python -m atlas.blog
"""
import html
import json
import urllib.request
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
DOCS = RAIZ / "docs" / "datos"
API = "https://public-api.wordpress.com/rest/v1.1/sites/literaturacoreana.wordpress.com/posts/?number=100&fields=title,URL,date,categories"

# fragmento de la URL -> (autores, obras, tema)
REL = {
    "diarios-en-la-dinastia-joseon": ([], [], "clasica"),
    "soy-toda-oidos-de-kim-hye-jin": (["김혜진"], [], "contemporanea"),
    "relatos-de-park-min-gyu": (["박민규"], [], "contemporanea"),
    "mamas-de-yeong-shin-ma": (["마영신"], [], "contemporanea"),
    "la-espera-de-keum-suk-gendry-kim": (["김금숙"], [], "contemporanea"),
    "manana-no-existe-de-yun-don-ju": (["윤동주"], ["윤동주-내일은_없다"], "moderna"),
    "produccion-literaria-en-los-20": (["김소월"], [], "moderna"),
    "la-leyenda-de-nakhwaam": ([], [], "clasica"),
    "de-tokio-a-seul-por-yi-gwangsu": (["이광수"], [], "fuera"),
    "almacenes-sampung": (["정이현"], [], "contemporanea"),
    "la-poesia-de-lee-yeong-gwang": (["이영광"], [], "contemporanea"),
    "literatura-norcoreana": ([], [], "contemporanea"),
    "la-obra-de-hwang-sun-won": (["황순원"], [], "contemporanea"),
    "filosofia-zen-y-poesia-coreana": ([], [], "clasica"),
    "inmigracion-coreana-en-venezuela": ([], [], "fuera"),
    "poeta-coreano-nam-jin-woo": (["남진우"], [], "contemporanea"),
    "la-panaderia-encantada-de-koo-byung-mo": (["구병모"], [], "contemporanea"),
    "kim-keun": (["김근"], [], "contemporanea"),
    "el-suicidio-en-la-literatura-coreana": ([], [], "moderna"),
    "obra-de-an-minyong": (["안민영", "박효관"], [], "clasica"),
    "la-ciencia-ficcion-en-la-literatura-coreana": ([], [], "contemporanea"),
    "literatura-zainichi": (["유미리"], [], "fuera"),
    "literatura-infantil-coreana-y-bang-jeong-hwan": (["방정환"], [], "moderna"),
    "la-cancion-de-las-oropendolas": ([], [], "clasica"),
    "jung-kut-byol": (["정끝별"], [], "contemporanea"),
    "obra-de-takbeon-oh": (["오탁번"], [], "contemporanea"),
    "la-obra-de-taeyeon-won": (["원태연"], [], "contemporanea"),
    "herederos-de-kim-nae-seong": (["김내성", "서미애", "정유정", "김언수", "김영하"], [], "contemporanea"),
    "de-seok-gyu-choi": (["최석규"], [], "contemporanea"),
    "hae-gwi": ([], [], "clasica"),
    "mito-de-la-princesa-bari": (["황석영"], [], "clasica"),
    "webtoon-narrativa-digital-coreana": ([], [], "contemporanea"),
    "lee-jenny": (["이제니"], [], "contemporanea"),
    "han-yong-un": (["한용운"], ["한용운-님의_침묵"], "moderna"),
    "la-comida-coreana-y-sus-historias": (["한강"], [], "contemporanea"),
    "mujer-hecha-gasolina": (["허영자"], [], "contemporanea"),
    "periodo-colonial-japones": (["채만식", "주요한", "홍명희"], [], "moderna"),
    "la-literatura-queer-en-corea": (["최은영", "최진영", "한강"], [], "contemporanea"),
    "hibridismo-literatura-contemporanea-coreana": (["최윤", "조세희"], [], "contemporanea"),
    "una-busqueda-de-la-lengua": (["장지연"], [], "moderna"),
    "lady-hyegyeong": (["혜경궁 홍씨"], [], "clasica"),
    "la-tragedia-de-inhyeon": ([], [], "clasica"),
    "kuunmong": (["김만중"], ["김만중-구운몽"], "clasica"),
    "hong-gildong-jeon": (["허균"], ["허균-홍길동전"], "clasica"),
    "kumo-sinhwa": (["김시습"], ["김시습-만복사저포기"], "clasica"),
    "teatro-coreano": ([], [], "clasica"),
    "tripitaka": ([], [], "clasica"),
    "la-oralidad-como-hecho-literario": ([], [], "clasica"),
    "cancion-que-pasa-de-voz-en-voz": ([], [], "clasica"),
    "los-ninos-de-sorabol": ([], [], "clasica"),
    "fundacion-de-paekche": ([], [], "clasica"),
    "rey-yuri-de-koguryo": ([], [], "clasica"),
    "chumong": ([], [], "clasica"),
    "patrimonio-literario": ([], [], "clasica"),
    "trasmision-de-un-mito": (["일연"], [], "clasica"),
    "la-voz-de-una-gisaeng": (["황진이"], [], "clasica"),
    "heo-gyun": (["허균"], ["허균-홍길동전"], "clasica"),
    "gasa-": (["정철"], [], "clasica"),
    "hansi-": ([], [], "clasica"),
    "goryeo-gayo": ([], ["작자_미상-청산별곡", "작자_미상-가시리"], "clasica"),
    "hyangga-": ([], [], "clasica"),
    "si-%e8%a9%a9": ([], [], "clasica"),
    "una-bala-perdida": (["이범선"], [], "contemporanea"),
    "rey-dongmyeong-por-yi-gyu-bo": (["이규보"], [], "clasica"),
    "kim-myeong-ri": (["김명리"], [], "contemporanea"),
    "hwang-in-sook": (["황인숙"], [], "contemporanea"),
    "kim-ki-dong": ([], [], "contemporanea"),
    "por-hyon-chin-gon": (["현진건"], ["현진건-술_권하는_사회"], "moderna"),
    "por-ko-un": (["고은"], [], "contemporanea"),
    "a-mi-hermana-poesia-zen": ([], [], "clasica"),
    "ulhwa-la-exorcista-de-kim-dong-ri": (["김동리"], [], "contemporanea"),
    "ungnyeo-la-mujer-oso": ([], [], "clasica"),
    "bienvenidos-": (["성삼문"], [], "clasica"),
}


def construir():
    req = urllib.request.Request(API, headers={"User-Agent": "atlas-literatura-coreana"})
    posts = json.load(urllib.request.urlopen(req, timeout=60))["posts"]
    salida, sin = [], []
    for p in posts:
        rel = next((v for k, v in REL.items() if k in p["URL"]), None)
        if rel is None:
            sin.append(p["URL"])
            rel = ([], [], "")
        titulo = html.unescape(p["title"]).replace("<strong>", "").replace("</strong>", "").strip()
        salida.append({"t": titulo, "u": p["URL"], "f": p["date"][:10], "a": rel[0], "o": rel[1], "tema": rel[2]})
    (DOCS / "blog.json").write_text(json.dumps(salida, ensure_ascii=False, separators=(",", ":")))
    print(f"{len(salida)} entradas; sin relación: {sin}")


if __name__ == "__main__":
    construir()
