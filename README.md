# Atlas computacional de la literatura coreana

Web interactiva y motor de lectura para la literatura coreana de dominio público: 3.009 obras de 211 autores, de los hyangga de Silla a 1962, unos 6,9 millones de palabras. Incluye mapa de lugares, línea de tiempo, red de revistas y escuelas, estilometría, catálogo de traducciones al español y un lector anotado palabra por palabra. La interfaz está en español, coreano e inglés.

**Sitio:** https://rainvare.github.io/atlas-literatura-coreana/

| Género | Obras |
|---|---|
| poesía | 2060 |
| narrativa | 529 |
| ensayo | 264 |
| infantil | 141 |
| teatro | 15 |

## Qué hay en el sitio

| Vista | Qué muestra | De dónde sale |
|---|---|---|
| Mapa | 101 lugares nombrados en las obras (tamaño = menciones) y el lugar de nacimiento de los autores | Nombres propios detectados por Kiwi, geocodificados con Wikidata y revisados a mano; se cuentan solo al inicio de palabra |
| Literatura clásica | Periodos (Silla, Goryeo, Joseon temprano y tardío), formas (hyangga, sogyo, sijo, gasa, hansi, canciones populares, novela clásica, pansori, prosa) y todas las obras por autor, con o sin fecha | Wikisource + notas editoriales; las obras sin año llevan un periodo aproximado (≈) según la vida del autor |
| Tiempo | Obras por año (modernas) o por década (clásicas) y género, la vida de cada autor con sus obras y una columna con las obras sin año de cada autor | Años de las páginas de autor y de obra de Wikisource |
| Red | Autores unidos a revistas (Changjo, Baekjo, Gaebyeok, Simunhak), grupos (Guinhoe), corrientes y escuelas | Historia literaria general, marcada como «nota editorial» |
| Estilo | Mapa PCA de la frecuencia de partículas y terminaciones (estilometría de Burrows), por autor o por obra (desde 400 palabras), tabla de rasgos y palabras distintivas (TF-IDF) | Análisis morfológico propio |
| Fuera de Corea | Estudios, exilios, migraciones y cárceles de los autores fuera de la península, obras que nombran lugares de fuera y las literaturas de la diáspora posteriores a 1962 | Itinerarios curados (`atlas/exterior.py`) |
| Traducciones | Autores con libros en español (reseñas propias), antologías y el catálogo completo con editoriales, traductores y países | Datos abiertos de LTI Korea, descargados con `notebooks/catalogo_lti.ipynb`, y Open Library |
| Acerca | Qué hace el Atlas, método, licencias, la autora y cómo citarlo | — |
| Lector | Texto coreano con glosa al tocar cada palabra (morfemas, lema, español, inglés, hanja, romanización), texto paralelo en español, ortografía de época, notas de contexto y chat | Corpus + glosario + traducciones de trabajo |
| Concordancias | Búsqueda por lema en todo el corpus (total y una muestra de hasta 300 apariciones repartida por las obras) o por texto literal dentro de un autor, en formato KWIC | Índice de lemas |

## Fuentes y licencias

- **Textos:** volcado completo de Wikisource coreano (`kowikisource-pages-articles`), siguiendo la lista de obras de cada página de autor. Entran los autores coreanos nacidos entre 1840 y 1935 y muertos en 1962 o antes: en Corea sus obras son de dominio público, porque el plazo de 30 o 50 años venció antes de la ampliación a 70 años de 2013. Se excluyen las traducciones, los textos en chino clásico y las secciones no literarias.
- **Autores con fecha de muerte desconocida** (sobre todo escritores que pasaron al Norte o fueron llevados allí, como Kim Eok, Kim Gi-rim o Yi Tae-jun): entran porque Wikisource los publica como dominio público, y cada obra lo indica en su licencia («dominio público según Wikisource»). Si se confirma que alguno murió después de 1962, se añade a `MUERTES_POSTERIORES` en `atlas/volcado_completo.py` y sale del corpus. Ya están excluidos los que Wikisource lista sin fecha pero murieron después de 1962.
- **Clásicos:** autores de Silla, Goryeo y Joseon y obras anónimas de las categorías literarias de Wikisource (novela clásica, pansori, sijo, gasa, hyangga, canciones de Goryeo y populares). Cuando la página trae el original en chino clásico y una traducción coreana, se lee la traducción y el original queda en la opción «ortografía de época». Los textos que solo existen en chino clásico se muestran con la lectura coreana y el significado de cada carácter (paquete `hanja` y Wikcionario).
- **Años:** los de la lista de obras del autor y, si faltan, los de la cabecera o la categoría de la página de la obra.
- **Autores y lugares:** Wikidata (CC0), con revisión manual de coordenadas y nombres.
- **Glosario:** Wikcionario en inglés y en español, vía los volcados de kaikki.org (CC BY-SA 4.0). Donde no hay glosa española, se traduce la inglesa con Opus-MT (Helsinki-NLP, CC BY 4.0), y el lector la marca como «automática». `datos/glosario.json` hereda la licencia CC BY-SA.
- **Traducciones literarias** (`atlas/traducciones_literarias.py`): 32 poemas clave traducidos al español verso a verso, con las mismas líneas que el original para leerlos en paralelo. Las demás obras pueden traducirse en el momento con el modelo del chat; esas versiones se marcan como automáticas y no se guardan en el servidor.
- **Traducciones de trabajo** (`datos/traducciones_trabajo.json`): versiones al español de 18 poemas hechas con asistencia de IA para estudio; el lector lo advierte.
- **Blog** (`atlas/blog.py`): títulos, fechas y enlaces de las entradas de literaturacoreana.wordpress.com (API pública de WordPress), relacionados a mano con autores, obras y temas del Atlas.
- **Mapas:** Natural Earth vía `world-atlas`, recortados y simplificados con `atlas/geo/recortar.mjs` (unos 30 KB comprimidos por mapa).
- **Catálogo de traducciones:** LTI Korea, «한국문학 번역출간도서정보» (data.go.kr 3043698), bajo la Korea Open Government License (atribución, uso no comercial). El robots.txt de la biblioteca de LTI no admite rastreadores automáticos, por eso el catálogo se descarga con un script que ejecuta una persona.

## Cómo se construye

```bash
pip install -r requirements.txt

# 1. Corpus desde el volcado de Wikisource (~150 MB): primero a SQLite, después las obras
python -m atlas.volcado_completo cargar ruta/a/kowikisource-AAAAMMDD-pages-articles.xml.bz2
python -m atlas.volcado_completo construir
python -m atlas.autores_wd          # metadatos de autores en Wikidata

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

El lector y la portada tienen un chat para preguntar sobre la obra abierta, en modo investigación o aprendizaje del coreano. Por defecto usa un **puente propio** (`servidor/worker.js`, un Cloudflare Worker gratuito) que reenvía la pregunta a un modelo abierto: Qwen o Llama en Groq. La clave del proveedor vive solo como secreto del Worker; los visitantes no necesitan cuenta ni clave.

- El puente limita cada visitante a 12 preguntas por minuto, acepta solo peticiones desde el sitio del Atlas y elige automáticamente el primer modelo disponible (`qwen/qwen3-32b`, `openai/gpt-oss-120b`, `llama-3.3-70b-versatile`).
- Desde «Conexión» se puede usar otro servicio compatible con OpenAI o un modelo local con Ollama (`OLLAMA_ORIGINS="https://rainvare.github.io" ollama serve`).

Para desplegar el puente: en dash.cloudflare.com, *Workers & Pages → Create → Create Worker* (nombre `atlas-chat`), pegar `servidor/worker.js` en *Edit code*, desplegar y añadir el secreto `GROQ_API_KEY` (gratuito en console.groq.com) en *Settings → Variables and Secrets*. Después, la dirección (hoy `https://atlas-chat.rainvare.workers.dev`) va en la constante `PUENTE` de `docs/app.js`. La carpeta también incluye una versión en Python (`app.py` + `Dockerfile`) para cualquier servidor con Docker.

## Visitas

El sitio cuenta visitas sin cookies ni direcciones IP: cada cambio de sección envía al puente la sección, el idioma, si el dispositivo es táctil, si es el inicio de una sesión del navegador y, en ese caso, el sitio de origen. El Worker guarda esos datos con el día, la hora y el país que informa Cloudflare en una base D1 (`atlas-visitas`).

El resumen está en una página que no se enlaza desde el sitio ni la indexan los buscadores: https://rainvare.github.io/atlas-literatura-coreana/estadisticas-k7q2.html

## Limitaciones

- La ortografía de época (por ejemplo, la de Yi Sang) se analiza peor; el lector lo avisa.
- La posición de los poemas breves en el mapa de estilo es inestable, porque tienen pocas palabras.
- Las menciones de lugares se cuentan por coincidencia literal del nombre; algunas pueden ser homónimos.
- El glosario cubre el 90 % de las apariciones de palabras (sin contar nombres propios). Muchas glosas españolas son traducción automática de la inglesa y están marcadas.
- Una cuarta parte de las obras no tiene año en Wikisource y no aparece en la línea de tiempo.
- El análisis de cada palabra es el de su primera aparición en el corpus; en palabras ambiguas puede no ser el del contexto.

## Estructura

```
atlas/            pipeline en Python (corpus, análisis, glosario, contexto, construcción)
datos/            corpus (una obra por archivo), glosario, lugares curados, traducciones de trabajo
docs/             sitio estático (GitHub Pages): index.html, app.js, i18n.js, estilo.css
servidor/         puente del chat: Cloudflare Worker (worker.js) o FastAPI con Docker (app.py)
docs/datos/       catálogo, textos por partes y fragmentos de análisis, glosario y concordancias
tests/            comprobaciones de datos
```
