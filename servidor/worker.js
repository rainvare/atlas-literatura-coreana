/**
 * Puente del chat del Atlas en Cloudflare Workers (plan gratuito: 100.000 peticiones al día).
 * Recibe las preguntas de la web y las pasa a un modelo abierto en Groq. La clave vive solo aquí.
 *
 * Despliegue (desde el navegador, sin instalar nada):
 *   1. dash.cloudflare.com → Workers & Pages → Create → Create Worker → nombre «atlas-chat» → Deploy.
 *   2. «Edit code»: pegar este archivo entero → Deploy.
 *   3. Settings → Variables and Secrets → Add → tipo «Secret», nombre GROQ_API_KEY, valor: la clave de console.groq.com.
 *   La dirección queda como https://atlas-chat.<tu-subdominio>.workers.dev
 */
const ORIGENES = ["https://rainvare.github.io", "http://localhost:8765", "http://localhost:8000"];
const PREFERIDOS = ["openai/gpt-oss-120b", "llama-3.3-70b-versatile", "qwen/qwen3-32b", "openai/gpt-oss-20b", "llama-3.1-8b-instant"];
const MAX_MENSAJES = 16, MAX_CARACTERES = 30000, MAX_TOKENS = 1200, POR_MINUTO = 12;
const uso = new Map(); // límite aproximado por visitante (cada instancia del worker lleva su propia cuenta)
let modeloElegido = null;

function cors(origen) {
  return {
    "Access-Control-Allow-Origin": ORIGENES.includes(origen) ? origen : ORIGENES[0],
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin",
  };
}
const json = (obj, status, origen) => new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json", ...cors(origen) } });

let disponibles = null;
const agotado = new Map(); // modelo -> momento hasta el que se evita (límite diario o por minuto de Groq)
async function modelos(env) { // los modelos preferidos que Groq ofrece hoy, en orden, salvo los agotados
  if (env.MODELO) return [env.MODELO];
  if (!disponibles) {
    try {
      const r = await fetch("https://api.groq.com/openai/v1/models", { headers: { Authorization: `Bearer ${env.GROQ_API_KEY}` } });
      disponibles = new Set(((await r.json()).data || []).map((m) => m.id));
    } catch (e) { disponibles = new Set(PREFERIDOS); }
  }
  const lista = PREFERIDOS.filter((m) => disponibles.has(m));
  const libres = lista.filter((m) => !(agotado.get(m) > Date.now()));
  return libres.length ? libres : lista;
}
async function modelo(env) { return (await modelos(env))[0] || PREFERIDOS[0]; }

// Visitas sin cookies ni IP: se guarda día, hora, ruta, sitio de origen, país (de Cloudflare), idioma y tipo de dispositivo.
const RUTA_STATS = "/estadisticas-k7q2";
async function visita(req, env, origen) {
  if (!env.DB) return json({ ok: false }, 200, origen);
  let b = {};
  try { b = await req.json(); } catch (e) { /* vacío */ }
  const ahora = new Date(), corta = (v, n) => String(v || "").slice(0, n);
  let ref = corta(b.ref, 200);
  try { ref = ref ? new URL(ref).hostname : ""; } catch (e) { ref = ""; }
  await env.DB.prepare("INSERT INTO visitas (dia, hora, ruta, ref, pais, idioma, movil, nueva) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(ahora.toISOString().slice(0, 10), ahora.getUTCHours(), corta(b.ruta, 60), ref, corta(req.cf?.country, 2), corta(b.idioma, 5), b.movil ? 1 : 0, b.nueva ? 1 : 0).run();
  return json({ ok: true }, 200, origen);
}
async function estadisticas(env, origen, dias) {
  const desde = new Date(Date.now() - dias * 864e5).toISOString().slice(0, 10);
  const q = (sql) => env.DB.prepare(sql).bind(desde).all().then((r) => r.results);
  const [porDia, rutas, refs, paises, idiomas, horas, tot] = await Promise.all([
    q("SELECT dia, COUNT(*) AS vistas, SUM(nueva) AS nuevas FROM visitas WHERE dia >= ? GROUP BY dia ORDER BY dia"),
    q("SELECT ruta, COUNT(*) AS n FROM visitas WHERE dia >= ? GROUP BY ruta ORDER BY n DESC LIMIT 25"),
    q("SELECT ref, COUNT(*) AS n FROM visitas WHERE dia >= ? AND ref != '' GROUP BY ref ORDER BY n DESC LIMIT 20"),
    q("SELECT pais, COUNT(*) AS n FROM visitas WHERE dia >= ? GROUP BY pais ORDER BY n DESC LIMIT 30"),
    q("SELECT idioma, COUNT(*) AS n FROM visitas WHERE dia >= ? GROUP BY idioma ORDER BY n DESC"),
    q("SELECT hora, COUNT(*) AS n FROM visitas WHERE dia >= ? GROUP BY hora ORDER BY hora"),
    q("SELECT COUNT(*) AS vistas, SUM(nueva) AS nuevas, SUM(movil) AS movil FROM visitas WHERE dia >= ?"),
  ]);
  return json({ dias, desde, total: tot[0], porDia, rutas, refs, paises, idiomas, horas }, 200, origen);
}

export default {
  async fetch(req, env) {
    const origen = req.headers.get("Origin") || "";
    if (req.method === "OPTIONS") return new Response(null, { headers: cors(origen) });
    const url = new URL(req.url);
    if (url.pathname === "/visita" && req.method === "POST") {
      if (origen && !ORIGENES.includes(origen)) return json({ ok: false }, 403, origen);
      return visita(req, env, origen);
    }
    if (url.pathname === RUTA_STATS && req.method === "GET") return estadisticas(env, origen, Math.min(365, Math.max(1, +(url.searchParams.get("dias") || 30))));
    if (req.method === "GET") {
      if (!env.GROQ_API_KEY) return json({ estado: "sin clave", detalle: "Falta el secreto GROQ_API_KEY." }, 200, origen);
      return json({ estado: "listo", proveedor: "groq", modelo: await modelo(env) }, 200, origen);
    }
    if (req.method !== "POST" || !url.pathname.endsWith("/chat/completions")) return json({ detail: "No encontrado" }, 404, origen);
    if (origen && !ORIGENES.includes(origen)) return json({ detail: "Origen no permitido." }, 403, origen);
    if (!env.GROQ_API_KEY) return json({ detail: "El chat aún no tiene clave configurada." }, 503, origen);

    const ip = req.headers.get("CF-Connecting-IP") || "?", ahora = Date.now();
    const recientes = (uso.get(ip) || []).filter((t) => ahora - t < 60000);
    if (recientes.length >= POR_MINUTO) return json({ detail: "Demasiadas preguntas seguidas. Espera un momento." }, 429, origen);
    uso.set(ip, [...recientes, ahora]);

    let cuerpo;
    try { cuerpo = await req.json(); } catch (e) { return json({ detail: "JSON inválido" }, 400, origen); }
    const mensajes = (cuerpo.messages || []).filter((m) => ["system", "user", "assistant"].includes(m.role)).slice(-MAX_MENSAJES)
      .map((m) => ({ role: m.role, content: String(m.content || "") }));
    if (!mensajes.length || mensajes.reduce((n, m) => n + m.content.length, 0) > MAX_CARACTERES) return json({ detail: "La pregunta o el contexto son demasiado largos." }, 413, origen);

    let r, elegido;
    for (const m of await modelos(env)) { // si un modelo llegó a su límite, se pasa al siguiente
      elegido = m;
      const datos = { model: m, messages: mensajes, stream: true, max_tokens: cuerpo.largo ? 3500 : MAX_TOKENS, temperature: cuerpo.largo ? 0.3 : 0.4 };
      if (m.includes("qwen3")) datos.reasoning_format = "hidden";
      if (m.includes("gpt-oss")) { datos.reasoning_effort = "low"; datos.include_reasoning = false; }
      r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.GROQ_API_KEY}` }, body: JSON.stringify(datos),
      });
      if (r.status !== 429) break;
      const espera = /per day|RPD|TPD/.test(await r.clone().text()) ? 3600e3 : 60e3;
      agotado.set(m, Date.now() + espera);
    }
    if (!r.ok) return json({ detail: `${r.status} ${(await r.text()).slice(0, 300)}` }, r.status === 429 ? 429 : 502, origen);
    return new Response(r.body, { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", "X-Modelo": elegido, ...cors(origen) } });
  },
};
