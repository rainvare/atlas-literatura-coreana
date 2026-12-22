"""Autores con obra traducida al español: reseñas propias, libros y enlaces.

    python -m atlas.contemporaneos
"""
import json
from collections import defaultdict
from pathlib import Path

from atlas.autores_contemporaneos import BIOS, DIASPORA, OPEN_LIBRARY
from atlas.editoriales_web import EDITORIALES_WEB

RAIZ = Path(__file__).resolve().parent.parent
DOCS = RAIZ / "docs" / "datos"


def construir():
    regs = json.loads((RAIZ / "datos" / "traducciones_es.json").read_text())["registros"]
    atlas = {a["ko"] for a in json.loads((DOCS / "autores.json").read_text())}
    libros = defaultdict(list)
    nombres = defaultdict(list)
    for r in regs:
        if r["antologia"] or not r["autor_ko"]:
            continue
        libros[r["autor_ko"]].append(r["id"])
        if r["autor"]:
            nombres[r["autor_ko"]].append(r["autor"])
    for i, b in enumerate(OPEN_LIBRARY):
        libros[b["autor_ko"]].append(f"ol{i}")
    i18n_p = RAIZ / "datos" / "textos_i18n.json"
    i18n = json.loads(i18n_p.read_text()) if i18n_p.exists() else {}
    autores = []
    for ko, ids in libros.items():
        es, anios, bio = BIOS.get(ko, (None, "", ""))
        if not es:
            n = max(set(nombres[ko]), key=nombres[ko].count) if nombres[ko] else ko
            es = n.title() if n.isupper() else n
        autores.append({"ko": ko, "es": es, "anios": anios, "bio": bio, "libros": ids, "en_atlas": ko in atlas, "diaspora": ko in DIASPORA,
                        **{f"bio_{l}": i18n[l]["bio"].get(ko, "") for l in i18n if bio}})
    autores.sort(key=lambda a: (-len(a["libros"]), a["es"]))
    ol = [dict(b, id=f"ol{i}", editorial_web=EDITORIALES_WEB.get(b["editorial"])) for i, b in enumerate(OPEN_LIBRARY)]
    (DOCS / "contemporaneos.json").write_text(json.dumps({"autores": autores, "open_library": ol}, ensure_ascii=False, separators=(",", ":")))
    print(f"{len(autores)} autores, {sum(1 for a in autores if a['bio'])} con reseña, {sum(a['diaspora'] for a in autores)} de la diáspora")


if __name__ == "__main__":
    construir()
