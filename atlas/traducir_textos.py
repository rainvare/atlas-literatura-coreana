"""Traduce al inglés y al coreano las reseñas de autores y las descripciones de libros,
usando el modelo del puente del chat (Cloudflare Worker -> Groq). Guarda en datos/textos_i18n.json.

    python -m atlas.traducir_textos
"""
import json
import re
import time
import urllib.request
from pathlib import Path

from atlas.autores_contemporaneos import BIOS

RAIZ = Path(__file__).resolve().parent.parent
SALIDA = RAIZ / "datos" / "textos_i18n.json"
PUENTE = "https://atlas-chat.rainvare.workers.dev/v1/chat/completions"
LENGUAS = {"en": "inglés", "ko": "coreano (registro escrito, estilo de enciclopedia; nombres coreanos en hangul)"}


def pedir(sistema, usuario):
    cuerpo = json.dumps({"model": "auto", "stream": True, "largo": True, "messages": [{"role": "system", "content": sistema}, {"role": "user", "content": usuario}]}).encode()
    req = urllib.request.Request(PUENTE, data=cuerpo, headers={"Content-Type": "application/json", "Origin": "http://localhost:8765", "User-Agent": "atlas"})
    texto = ""
    with urllib.request.urlopen(req, timeout=180) as r:
        for linea in r:
            s = linea.decode().strip().removeprefix("data:").strip()
            if s and s != "[DONE]":
                try:
                    texto += json.loads(s)["choices"][0]["delta"].get("content") or ""
                except (json.JSONDecodeError, KeyError, IndexError):
                    pass
    m = re.search(r"\{[\s\S]*\}", texto)
    return json.loads(m.group(0)) if m else {}


TITULOS_EN = {"Actos humanos": "Human Acts", "Imposible decir adiós": "We Do Not Part", "La vegetariana": "The Vegetarian", "Blanco": "The White Book",
    "La clase de griego": "Greek Lessons", "Por favor, cuida de mamá": "Please Look After Mom", "Kim Ji-young, nacida en 1982": "Kim Jiyoung, Born 1982",
    "Almendra": "Almond", "Conejo maldito": "Cursed Bunny", "Pachinko": "Pachinko", "La plaza": "The Square", "El huésped": "The Guest", "Bari, la princesa abandonada": "Princess Bari",
    "Ballena": "Whale", "Amor en la gran ciudad": "Love in the Big City", "La turista": "The Disaster Tourist", "Tengo derecho a destruirme": "I Have the Right to Destroy Myself",
    "Hierba": "Grass", "La espera": "The Waiting", "La gallina que soñaba con volar": "The Hen Who Dreamed She Could Fly", "La ola": "Wave", "Native Speaker": "Native Speaker",
    "Lágrimas en H Mart": "Crying in H Mart", "Tokio, estación de Ueno": "Tokyo Ueno Station", "El canto de la espada": "Song of the Sword", "La fortaleza helada": "The Fortress",
    "Tierra": "Land", "Los planificadores": "The Plotters", "El buen hijo": "The Good Son", "Porque odio Corea": "Because I Hate Korea", "Maninbo": "Maninbo (Ten Thousand Lives)",
    "Bienvenidos a la librería Hyunam-dong": "Welcome to the Hyunam-dong Bookshop", "La gran tienda de los sueños": "The Dallergut Dream Department Store",
    "Quiero morir, pero también comer tteokbokki": "I Want to Die but I Want to Eat Tteokbokki", "El sueño de las nueve nubes": "The Cloud Dream of the Nine",
    "Cinco bandidos": "Five Bandits", "Sobre mi hija": "Concerning My Daughter", "La asombrosa tienda de la señora Yeom": "The Second Chance Convenience Store"}


def glosario(lote, lengua):
    texto = " ".join(lote.values()).lower()
    if lengua == "en":
        pares = {k: v for k, v in TITULOS_EN.items() if k.lower() in texto}
    else:
        regs = json.loads((RAIZ / "datos" / "traducciones_es.json").read_text())["registros"]
        pares = {r["titulo"]: r["original"] for r in regs if r["original"] and len(r["titulo"]) > 4 and r["titulo"].lower() in texto}
        pares.update({"Actos humanos": "소년이 온다", "Imposible decir adiós": "작별하지 않는다", "La vegetariana": "채식주의자", "Maninbo": "만인보", "Tierra": "토지", "La plaza": "광장"})
        pares = {k: v for k, v in pares.items() if k.lower() in texto}
    return pares


def traducir(items, lengua, tam=18):
    base = (f"Traduce del español al {LENGUAS[lengua]} con estilo editorial cuidado. Devuelve SOLO un objeto JSON con las mismas claves y los textos traducidos. "
            + ("Los títulos de obras coreanas van con su título original coreano entre 『』 (libros) o 「」 (poemas y relatos); nunca traduzcas de vuelta un título del español. "
               if lengua == "ko" else "Use the established English title of a work when there is one; otherwise keep the Spanish title in italics. "))
    hecho = {}
    claves = list(items)
    for i in range(0, len(claves), tam):
        lote = {k: items[k] for k in claves[i:i + tam]}
        g = glosario(lote, lengua)
        sistema = base + (f"Títulos que debes usar: {json.dumps(g, ensure_ascii=False)}" if g else "")
        for intento in range(3):
            try:
                hecho.update(pedir(sistema, json.dumps(lote, ensure_ascii=False)))
                break
            except Exception as e:  # noqa: BLE001
                print("reintento", intento, e)
                time.sleep(15)
        time.sleep(6)
        print(lengua, len(hecho), "/", len(items))
    return hecho


def main():
    previo = json.loads(SALIDA.read_text()) if SALIDA.exists() else {}
    bios = {ko: v[2] for ko, v in BIOS.items() if v[2]}
    descs = json.loads((RAIZ / "datos" / "traducciones_descripciones.json").read_text())
    for lengua in LENGUAS:
        p = previo.setdefault(lengua, {"bio": {}, "desc": {}})
        falta_b = {k: v for k, v in bios.items() if k not in p["bio"]}
        falta_d = {k: v for k, v in descs.items() if k not in p["desc"]}
        p["bio"].update(traducir(falta_b, lengua, 12))
        p["desc"].update(traducir(falta_d, lengua, 25))
        SALIDA.write_text(json.dumps(previo, ensure_ascii=False, indent=0))


if __name__ == "__main__":
    main()
