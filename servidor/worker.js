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
const PREFERIDOS = ["qwen/qwen3-32b", "openai/gpt-oss-120b", "llama-3.3-70b-versatile", "openai/gpt-oss-20b"];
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

async function modelo(env) {
  if (env.MODELO) return env.MODELO;
  if (modeloElegido) return modeloElegido;
  try { // el primer modelo preferido que Groq ofrezca hoy
    const r = await fetch("https://api.groq.com/openai/v1/models", { headers: { Authorization: `Bearer ${env.GROQ_API_KEY}` } });
    const disponibles = new Set(((await r.json()).data || []).map((m) => m.id));
    modeloElegido = PREFERIDOS.find((m) => disponibles.has(m)) || [...disponibles].find((m) => /qwen/i.test(m)) || PREFERIDOS[0];
  } catch (e) { modeloElegido = PREFERIDOS[0]; }
  return modeloElegido;
}

export default {
  async fetch(req, env) {
    const origen = req.headers.get("Origin") || "";
    if (req.method === "OPTIONS") return new Response(null, { headers: cors(origen) });
    const url = new URL(req.url);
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

    const elegido = await modelo(env);
    const datos = { model: elegido, messages: mensajes, stream: true, max_tokens: MAX_TOKENS, temperature: 0.4 };
    if (elegido.includes("qwen3")) datos.reasoning_format = "hidden"; // sin el razonamiento interno en la respuesta
    if (elegido.includes("gpt-oss")) { datos.reasoning_effort = "low"; datos.include_reasoning = false; } // respuesta más rápida
    const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.GROQ_API_KEY}` }, body: JSON.stringify(datos),
    });
    if (!r.ok) return json({ detail: `${r.status} ${(await r.text()).slice(0, 300)}` }, r.status === 429 ? 429 : 502, origen);
    return new Response(r.body, { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", "X-Modelo": elegido, ...cors(origen) } });
  },
};
