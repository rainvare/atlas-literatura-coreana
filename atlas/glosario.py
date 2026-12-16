"""Glosario del corpus: cada lema que aparece en las obras, con glosa, hanja y romanización.

Fuentes, en orden de preferencia:
  1. Wikcionario en español (volcado de kaikki.org, CC BY-SA): pocas entradas, pero glosas humanas en español.
  2. Wikcionario en inglés (volcado de kaikki.org, CC BY-SA): glosa inglesa, hanja y romanización.
     La glosa española sale de traducir automáticamente esa glosa inglesa (Opus-MT en→es) y se marca así.
  3. Partículas y terminaciones gramaticales: tabla escrita a mano en docs/app.js (GRAMATICA).
Lo que no está en ninguna fuente queda sin glosa (el lector lo muestra como tal).
"""
from __future__ import annotations

import json
import re
from pathlib import Path

TAGS_ES = {
    "NNG": "sustantivo", "NNP": "nombre propio", "NNB": "sustantivo dependiente", "NR": "numeral", "NP": "pronombre",
    "VV": "verbo", "VA": "adjetivo", "VX": "auxiliar", "VCP": "cópula", "VCN": "cópula negativa", "MM": "determinante",
    "MAG": "adverbio", "MAJ": "conjunción", "IC": "interjección", "XR": "raíz", "XSN": "sufijo", "XSV": "sufijo verbal",
    "XSA": "sufijo adjetival", "XPN": "prefijo",
}

_JAMO_I = ["g", "kk", "n", "d", "tt", "r", "m", "b", "pp", "s", "ss", "", "j", "jj", "ch", "k", "t", "p", "h"]
_JAMO_M = ["a", "ae", "ya", "yae", "eo", "e", "yeo", "ye", "o", "wa", "wae", "oe", "yo", "u", "wo", "we", "wi", "yu", "eu", "ui", "i"]
_JAMO_F = ["", "k", "k", "k", "n", "n", "n", "t", "l", "k", "m", "l", "l", "l", "p", "l", "m", "p", "p", "t", "t", "ng", "t", "t", "k", "t", "p", "t"]


def romanizar(palabra: str) -> str:
    """Romanización revisada simplificada, sílaba por sílaba (sin asimilaciones). Solo como respaldo."""
    out = []
    for ch in palabra:
        c = ord(ch) - 0xAC00
        if 0 <= c < 11172:
            i, m, f = c // 588, (c % 588) // 28, c % 28
            out.append(_JAMO_I[i] + _JAMO_M[m] + _JAMO_F[f])
        else:
            out.append(ch)
    return "".join(out)


def _corta(g: str, n: int = 90) -> str:
    g = re.sub(r"\s*\([^)]*\)", "", g).strip(" ;,")
    return g if len(g) <= n else g[: n - 1].rsplit(" ", 1)[0] + "…"


def construir(lemas: dict[str, list], dic_en: Path, dic_es: Path, traducir=None, previo: dict | None = None) -> dict:
    """lemas: {lema: [frecuencia, etiqueta]}. Devuelve {lema: {...}}."""
    es = {}
    for line in open(dic_es, encoding="utf-8"):
        e = json.loads(line)
        if e.get("word") in lemas:
            gl = [g for s in e.get("senses", []) for g in s.get("glosses", [])]
            if gl:
                es.setdefault(e["word"], []).extend(gl)
    en = {}
    for line in open(dic_en, encoding="utf-8"):
        e = json.loads(line)
        w = e.get("word")
        if w in lemas and e.get("pos") not in ("character", "syllable", "romanization"):
            en.setdefault(w, []).append(e)
    out = {}
    for w, (freq, tag) in lemas.items():
        r = {"f": freq, "pos": TAGS_ES.get(tag.split("-")[0], tag)}
        ents = en.get(w, [])
        glosas = []
        for e in ents:
            for s in e.get("senses", []):
                for g in s.get("glosses", [])[:1]:
                    if g not in glosas and not g.lower().startswith(("alternative form", "romanization")):
                        glosas.append(g)
            for f in e.get("forms", []):
                tg = f.get("tags", [])
                if "hanja" in tg and "hanja" not in r and e is ents[0] and re.search(r"[一-鿿]", f["form"]):
                    r["hanja"] = f["form"]
                if "romanization" in tg and "rr" not in r:
                    r["rr"] = f["form"]
        if glosas:
            r["en"] = "; ".join(_corta(g) for g in glosas[:3])
        if w in es:
            r["es"] = "; ".join(_corta(g) for g in es[w][:3])
            r["es_fuente"] = "wikcionario"
        r.setdefault("rr", romanizar(w))
        out[w] = r
    for w, r in out.items():  # reutiliza glosas automáticas ya calculadas para la misma glosa inglesa
        p = (previo or {}).get(w)
        if p and "es" not in r and p.get("es_fuente") == "auto" and p.get("en") == r.get("en"):
            r["es"], r["es_fuente"] = p["es"], "auto"
    if traducir:
        # Se traduce segmento por segmento, con un artículo o un «to» delante para dar contexto
        # gramatical (sin él, «well» sale «bien» en vez de «pozo»), y luego se quita.
        pend = [w for w, r in out.items() if "en" in r and "es" not in r]
        segs, donde = [], []
        for w in pend:
            for j, sgm in enumerate(out[w]["en"].split("; ")):
                verbal = out[w]["pos"] in ("verbo", "adjetivo", "auxiliar")
                if verbal and not sgm.startswith("to "):
                    sgm = "to " + sgm
                elif out[w]["pos"] == "sustantivo" and len(sgm.split()) <= 3 and not re.match(r"(?i)(a|an|the|one's)\b", sgm):
                    sgm = "the " + sgm
                segs.append(sgm)
                donde.append(w)
        trad = traducir(segs)
        res = {}
        for w, t, fuente in zip(donde, trad, segs):
            coreano = re.findall(r"[가-힣]+", fuente)
            if coreano and not re.search(r"[가-힣]", t):
                t = t.rstrip(" .:") + " " + " ".join(coreano)
            t = re.sub(r"(?i)^(para |a )(?=\w+(r|rse)\b)", "", t.strip())
            t = re.sub(r"(?i)(^|, )(el|la|los|las|lo) ", r"\1", t).rstrip(".")
            if t and t not in res.setdefault(w, []):
                res[w].append(t)
        for w, ts in res.items():
            out[w]["es"] = "; ".join(ts)
            out[w]["es_fuente"] = "auto"
    return out


def traductor_opus(lote: int = 48):
    """Opus-MT inglés→español (Helsinki-NLP, CC BY 4.0), en CPU."""
    from transformers import MarianMTModel, MarianTokenizer
    import torch
    nombre = "Helsinki-NLP/opus-mt-en-es"
    tok, mod = MarianTokenizer.from_pretrained(nombre), MarianMTModel.from_pretrained(nombre).eval()
    torch.set_num_threads(2)

    def traducir(textos: list[str]) -> list[str]:
        res = []
        for i in range(0, len(textos), lote):
            b = tok(textos[i:i + lote], return_tensors="pt", padding=True, truncation=True, max_length=64)
            with torch.no_grad():
                g = mod.generate(**b, num_beams=2, max_new_tokens=64)
            res += [t.strip() for t in tok.batch_decode(g, skip_special_tokens=True)]
            print(f"  glosas traducidas: {len(res)}/{len(textos)}", flush=True)
        return res
    return traducir
