"""Lugar de nacimiento y escuelas de cada autor.

Se intenta primero Wikidata (CC0, `python -m atlas.wikidata`); si no responde, se usan estos datos
revisados a mano, que son de dominio público en cualquier enciclopedia. Las coordenadas son del municipio.
"""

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
}

# Solo escuelas compartidas por dos o más autores del corpus (son las que crean vínculos en la red).
ESCUELAS = {
    "배재고등보통학교": {"es": "Escuela Pai Chai", "en": "Pai Chai School", "miembros": ["김소월", "나도향"]},
    "휘문고등보통학교": {"es": "Escuela Hwimun", "en": "Hwimun School", "miembros": ["정지용", "김유정"]},
    "연희전문학교": {"es": "Colegio Yonhi (hoy Yonsei)", "en": "Yonhi College (now Yonsei)", "miembros": ["윤동주", "김유정"]},
    "도시샤 대학": {"es": "Universidad Doshisha (Kioto)", "en": "Doshisha University (Kyoto)", "miembros": ["윤동주", "정지용"]},
}
