"""Cliente mínimo y respetuoso de la API de Wikisource en coreano (textos de dominio público)."""
from __future__ import annotations

import re
import time

import httpx

API = "https://ko.wikisource.org/w/api.php"
UA = "AtlasLitCoreana/0.1 (proyecto academico de humanidades digitales)"
_c = httpx.Client(headers={"User-Agent": UA}, timeout=40)


def api(**params) -> dict:
    params |= {"format": "json", "formatversion": 2, "maxlag": 5}
    for intento in range(10):
        r = _c.get(API, params=params)
        if r.status_code == 429 or "maxlag" in r.text[:200]:
            time.sleep(30 * (intento + 1))
            continue
        r.raise_for_status()
        time.sleep(12.0)
        return r.json()
    raise RuntimeError("Wikisource no respondió (límite de frecuencia)")


def enlaces(titulo: str) -> list[str]:
    d = api(action="query", prop="links", titles=titulo, plnamespace=0, pllimit="max")
    return [l["title"] for p in d["query"]["pages"] for l in p.get("links", [])]


def wikitexto(titulo: str) -> tuple[str, str]:
    d = api(action="query", prop="revisions", titles=titulo, rvprop="content", rvslots="main", redirects=1)
    p = d["query"]["pages"][0]
    if "missing" in p:
        raise KeyError(titulo)
    return p["title"], p["revisions"][0]["slots"]["main"]["content"]


def html_renderizado(titulo: str) -> str:
    d = api(action="parse", page=titulo, prop="text", disablelimitreport=1, disableeditsection=1)
    return d["parse"]["text"]


def texto_de_html(h: str) -> str:
    import html as _h
    h = re.sub(r"<(script|style)[^>]*>.*?</\1>", "", h, flags=re.S)
    h = re.sub(r'<span[^>]*class="[^"]*pagenum[^"]*"[^>]*>.*?</span>', "", h, flags=re.S)
    h = re.sub(r'<table[^>]*class="[^"]*(licenseContainer|ws-noexport|header)[^"]*".*?</table>', "", h, flags=re.S)
    h = re.sub(r"<br\s*/?>", "\n", h)
    h = re.sub(r"</(p|div|h\d|li|tr)>", "\n\n", h)
    t = _h.unescape(re.sub(r"<[^>]+>", "", h))
    t = re.sub(r"[ \t]+\n", "\n", t)
    return re.sub(r"\n{3,}", "\n\n", t).strip()


def subpaginas(titulo: str) -> list[str]:
    d = api(action="query", list="allpages", apprefix=titulo + "/", apnamespace=0, aplimit="max")
    return [x["title"] for x in d["query"]["allpages"]]


def limpiar(wt: str) -> str:
    """Wikitexto → texto plano conservando versos y párrafos."""
    t = re.split(r"^==\s*라이선스\s*==", wt, flags=re.M)[0]
    t = re.sub(r"<!--.*?-->", "", t, flags=re.S)
    t = re.sub(r"__[A-Z]+__", "", t)  # palabras mágicas (__NOTOC__…)
    t = re.sub(r"<ref[^>]*/>|<ref[^>]*>.*?</ref>", "", t, flags=re.S)
    for _ in range(4):  # plantillas anidadas
        t = re.sub(r"\{\{[^{}]*\}\}", "", t)
    t = re.sub(r"\[\[(?:분류|Category|파일|File|그림|Image):[^\]]*\]\]", "", t)
    t = re.sub(r"\[\[[^\]|]*\|([^\]]*)\]\]", r"\1", t)
    t = re.sub(r"\[\[([^\]]*)\]\]", r"\1", t)
    t = re.sub(r"'{2,}", "", t)
    t = re.sub(r"<br\s*/?>", "\n", t)
    t = re.sub(r"</?(poem|center|div|span|p|small|big|sup|sub|u|s)[^>]*>", "", t)
    t = re.sub(r"^\s*[:;*#]+\s*", "", t, flags=re.M)
    t = re.sub(r"^=+\s*(.*?)\s*=+\s*$", r"\1", t, flags=re.M)
    t = re.sub(r"\n{3,}", "\n\n", t)
    return t.strip()
