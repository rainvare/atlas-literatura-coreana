"""Datos de autores revisados a mano: lugar de nacimiento (cuando Wikidata no lo trae o lo trae mal),
escuelas compartidas y la forma habitual de escribir cada nombre en alfabeto latino.
Las coordenadas son las del municipio.
"""
from .glosario import romanizar

NACIMIENTO = {
    "김소월": ("구성", "Kusong", 39.98, 125.24),
    "한용운": ("홍성", "Hongseong", 36.60, 126.66),
    "윤동주": ("룽징 (명동촌)", "Longjing (Mingdong)", 42.77, 129.42),
    "이상": ("서울", "Seúl", 37.57, 126.98),
    "현진건": ("대구", "Daegu", 35.87, 128.60),
    "김유정": ("춘천", "Chuncheon", 37.82, 127.73),
    "이효석": ("봉평", "Bongpyeong", 37.61, 128.38),
    "김동인": ("평양", "Pyongyang", 39.02, 125.75),
    "이육사": ("안동", "Andong", 36.57, 128.73),
    "정지용": ("옥천", "Okcheon", 36.31, 127.57),
    "나도향": ("서울", "Seúl", 37.57, 126.98),
    "채만식": ("군산 (임피)", "Gunsan (Impi)", 35.98, 126.84),
    "김영랑": ("강진", "Gangjin", 34.64, 126.77),
    "박용철": ("광주 (송정리)", "Gwangju (Songjeong-ri)", 35.14, 126.79),
    "오장환": ("보은 (회인)", "Boeun (Hoein)", 36.49, 127.73),
    "윤곤강": ("서산", "Seosan", 36.78, 126.45),
    "오일도": ("영양", "Yeongyang", 36.67, 129.11),
    "이장희": ("대구", "Daegu", 35.87, 128.60),
    "백신애": ("영천", "Yeongcheon", 35.97, 128.94),
    "권환": ("창원", "Changwon", 35.23, 128.68),
    "김교신": ("함흥", "Hamheung", 39.92, 127.54),
    "김남천": ("성천", "Songchon", 39.25, 126.22),
    "김상용": ("연천", "Yeoncheon", 38.10, 127.07),
    "윤백남": ("공주", "Gongju", 36.45, 127.12),
    "이무영": ("음성", "Eumseong", 36.94, 127.69),
    "이익상": ("전주", "Jeonju", 35.82, 127.15),
    "황석우": ("서울", "Seúl", 37.57, 126.98),
    "정순철": ("옥천", "Okcheon", 36.31, 127.57),
    "차상찬": ("춘천", "Chuncheon", 37.88, 127.73),
    "홍난파": ("화성 (남양)", "Hwaseong (Namyang)", 37.20, 126.82),
    "박영희": ("서울", "Seúl", 37.57, 126.98),
    "권구현": ("영동", "Yeongdong", 36.17, 127.78),
}

# Escuelas compartidas por dos o más autores del corpus (son las que crean vínculos en la red).
ESCUELAS = {
    "배재고등보통학교": {"es": "Escuela Pai Chai", "en": "Pai Chai School", "miembros": ["김소월", "나도향", "박용철"]},
    "휘문고등보통학교": {"es": "Escuela Hwimun", "en": "Hwimun School", "miembros": ["정지용", "김유정", "김영랑"]},
    "연희전문학교": {"es": "Colegio Yonhi (hoy Yonsei)", "en": "Yonhi College (now Yonsei)", "miembros": ["윤동주", "김유정"]},
    "도시샤 대학": {"es": "Universidad Doshisha (Kioto)", "en": "Doshisha University (Kyoto)", "miembros": ["윤동주", "정지용"]},
    "아오야마 학원": {"es": "Aoyama Gakuin (Tokio)", "en": "Aoyama Gakuin (Tokyo)", "miembros": ["박용철", "김영랑"]},
}

# Forma habitual del nombre en publicaciones en español e inglés; el resto se romaniza automáticamente.
NOMBRES = {
    "김소월": "Kim So-wol", "한용운": "Han Yong-un", "윤동주": "Yun Dong-ju", "이상": "Yi Sang", "현진건": "Hyun Jin-geon",
    "김유정": "Kim Yu-jeong", "이효석": "Yi Hyo-seok", "김동인": "Kim Dong-in", "이육사": "Yi Yuk-sa", "정지용": "Jeong Ji-yong",
    "나도향": "Na Do-hyang", "채만식": "Chae Man-sik", "이광수": "Yi Kwang-su", "최남선": "Choe Nam-seon", "방정환": "Bang Jeong-hwan",
    "심훈": "Sim Hun", "김영랑": "Kim Yeong-rang", "박용철": "Pak Yong-cheol", "노천명": "No Cheon-myeong", "강경애": "Kang Kyeong-ae",
    "이상화": "Yi Sang-hwa", "임화": "Im Hwa", "최서해": "Choe Seo-hae", "나혜석": "Na Hye-seok", "김명순": "Kim Myeong-sun",
    "신채호": "Sin Chae-ho", "이인직": "Yi In-jik", "백신애": "Baek Sin-ae", "오장환": "O Jang-hwan", "김내성": "Kim Nae-seong",
    "윤곤강": "Yun Gon-gang", "김억": "Kim Eok", "김기림": "Kim Gi-rim", "이태준": "Yi Tae-jun", "정철": "Jeong Cheol",
    "황진이": "Hwang Jini", "허균": "Heo Gyun", "김만중": "Kim Man-jung", "허난설헌": "Heo Nanseolheon", "이규보": "Yi Gyu-bo",
    "박인로": "Pak In-ro", "윤선도": "Yun Seon-do", "이황": "Yi Hwang", "정약용": "Jeong Yak-yong", "김시습": "Kim Si-seup", "오일도": "O Il-do", "변영로": "Byeon Yeong-ro", "계용묵": "Kye Yong-muk", "김사량": "Kim Sa-ryang",
}
APELLIDOS = {"김": "Kim", "이": "Yi", "박": "Pak", "최": "Choe", "정": "Jeong", "윤": "Yun", "한": "Han", "노": "No", "권": "Kwon",
             "오": "O", "임": "Im", "나": "Na", "현": "Hyeon", "강": "Kang", "변": "Byeon", "홍": "Hong", "채": "Chae", "계": "Kye",
             "남": "Nam", "조": "Jo", "황": "Hwang", "백": "Baek", "안": "An", "신": "Sin", "함": "Ham", "민": "Min", "양": "Yang",
             "차": "Cha", "지": "Ji", "방": "Bang", "심": "Sim", "엄": "Eom", "주": "Ju", "유": "Yu", "송": "Song", "장": "Jang"}


def nombre_es(ko: str) -> str:
    import re
    if ko == "작자 미상":
        return "Anónimo"
    if ko in NOMBRES:
        return NOMBRES[ko]
    ko = re.sub(r"\s*\(.*?\)", "", ko)
    if " " in ko:  # p. ej. «조선 효종»: reino y nombre de templo
        return " ".join(romanizar(p).capitalize() for p in ko.split())
    if ko.startswith("남궁"):
        ap, resto = "Namgung", ko[2:]
    else:
        ap, resto = APELLIDOS.get(ko[0], romanizar(ko[0]).capitalize()), ko[1:]
    pila = "-".join(romanizar(s) for s in resto)
    return f"{ap} {pila[:1].upper() + pila[1:]}" if pila else ap
