# Atlas computacional de la literatura coreana

Web interactiva y motor de lectura para la literatura coreana moderna de dominio público: 38 obras de 12 autores (1920–1946), con mapa de lugares, línea de tiempo, red de revistas y escuelas, estilometría, catálogo de traducciones al español y un lector anotado palabra por palabra. La interfaz está en español, coreano e inglés.

**Sitio:** https://rainvare.github.io/atlas-literatura-coreana/

## Qué hay en el sitio

| Vista | Qué muestra | De dónde sale |
|---|---|---|
| Mapa | 50 lugares nombrados en las obras (tamaño = menciones) y el lugar de nacimiento de cada autor | Nombres propios detectados por Kiwi, geocodificados con Wikidata y revisados a mano |
| Tiempo | Cada obra en su año y la vida de cada autor, sobre los periodos de la historia literaria | Corpus + notas editoriales |
| Red | Autores unidos a revistas (Changjo, Baekjo, Gaebyeok, Simunhak), grupos (Guinhoe), corrientes y escuelas | Historia literaria general, marcada como «nota editorial» |
| Estilo | Mapa PCA de la frecuencia de partículas y terminaciones (estilometría de Burrows), tabla de rasgos y palabras distintivas (TF-IDF) | Análisis morfológico propio |
| Traducciones | Títulos publicados en español, editoriales, traductores y países | API abierta de LTI Korea (se genera con un script; ver abajo) |
| Lector | Texto coreano con glosa al tocar cada palabra (morfemas, lema, español, inglés, hanja, romanización), texto paralelo en español, ortografía de época, notas de contexto y chat | Corpus + glosario + traducciones de trabajo |
| Concordancias | Búsqueda por lema o texto literal en todo el corpus, en formato KWIC | Índice de lemas |

## Fuentes y licencias

- **Textos:** volcado completo de Wikisource coreano (`kowikisource-pages-articles`). Solo obras cuyo autor murió hace más de 70 años, de dominio público.
- **Autores y lugares:** Wikidata (CC0), con revisión manual de coordenadas y nombres.
- **Glosario:** Wikcionario en inglés y en español, vía los volcados de kaikki.org (CC BY-SA 4.0). Donde no hay glosa española, se traduce la inglesa con Opus-MT (Helsinki-NLP, CC BY 4.0), y el lector la marca como «automática». `datos/glosario.json` hereda la licencia CC BY-SA.
- **Traducciones de trabajo** (`datos/traducciones_trabajo.json`): versiones al español de los 18 poemas, alineadas verso a verso y hechas con asistencia de IA para estudio. No son traducciones publicadas; el lector lo advierte.
- **Catálogo de traducciones:** LTI Korea, «한국문학 번역출간도서정보» (data.go.kr 3043698), bajo la Korea Open Government License (atribución, uso no comercial). El robots.txt de la biblioteca de LTI no admite rastreadores automáticos, por eso el catálogo se descarga con un script que ejecuta una persona.

## Cómo se construye

```bash
pip install -r requirements.txt

# 1. Corpus desde el volcado de Wikisource (~150 MB)
python -m atlas.volcado ruta/a/kowikisource-AAAAMMDD-pages-articles.xml.bz2

# 2. (opcional) Catálogo de traducciones al español desde la API de LTI Korea
python -m atlas.traducciones_lti

# 3. Datos de la web
python -m atlas.construir

# 4. Comprobaciones
python -m pytest -q tests

# Ver el sitio en local
python -m http.server -d docs 8000
```

El glosario (`datos/glosario.json`) ya está en el repositorio. Regenerarlo requiere los volcados de kaikki.org y `transformers` + `torch` para las glosas automáticas (ver `atlas/glosario.py`).

## El chat

El lector incluye un chat para preguntar sobre la obra abierta, con dos modos: investigación y aprendizaje del coreano. Funciona con cualquier servicio compatible con la API de OpenAI (`/v1/chat/completions`), con la clave de quien lo usa. La clave se guarda solo en el navegador y la petición va directamente al servicio elegido, sin pasar por ningún servidor del proyecto. Para usarlo sin clave, con un modelo local:

```bash
OLLAMA_ORIGINS="https://rainvare.github.io" ollama serve
ollama pull qwen2.5:7b
```

El chat recibe el texto completo de la obra (o sus primeros 14.000 caracteres) y la línea elegida.

## Limitaciones

- La ortografía de época (por ejemplo, la de Yi Sang) se analiza peor; el lector lo avisa.
- La posición de los poemas breves en el mapa de estilo es inestable, porque tienen pocas palabras.
- Las menciones de lugares se cuentan por coincidencia literal del nombre; algunas pueden ser homónimos.
- 3.800 lemas (sobre todo nombres propios, dialecto y formas raras) no tienen glosa.

## Estructura

```
atlas/            pipeline en Python (corpus, análisis, glosario, contexto, construcción)
datos/            corpus, glosario, lugares curados, traducciones de trabajo
docs/             sitio estático (GitHub Pages): index.html, app.js, i18n.js, estilo.css, datos/
tests/            comprobaciones de datos
```
