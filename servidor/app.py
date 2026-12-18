"""Puente del chat del Atlas: recibe las preguntas de la web y las pasa a un modelo abierto.

La clave del proveedor vive solo aquí, como secreto del Space (nunca en la web):
  GROQ_API_KEY   clave gratuita de console.groq.com (preferida: rápida y con modelos Qwen y Llama)
  HF_TOKEN       alternativa: token de Hugging Face para Inference Providers
Variables opcionales: MODELO (fuerza un modelo), ORIGENES (orígenes permitidos, separados por comas).
"""
import json
import os
import time
from collections import defaultdict, deque

import httpx
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, StreamingResponse

ORIGENES = [o.strip() for o in os.environ.get("ORIGENES", "https://rainvare.github.io,http://localhost:8000,http://localhost:8765").split(",")]
PREFERIDOS_GROQ = ["qwen/qwen3-32b", "openai/gpt-oss-120b", "llama-3.3-70b-versatile", "openai/gpt-oss-20b"]
PREFERIDOS_HF = ["Qwen/Qwen2.5-72B-Instruct", "Qwen/Qwen3-32B", "meta-llama/Llama-3.3-70B-Instruct"]
MAX_MENSAJES, MAX_CARACTERES, MAX_TOKENS = 16, 30_000, 1200
POR_MINUTO, POR_DIA = 12, 150

app = FastAPI(title="Atlas · chat")
app.add_middleware(CORSMiddleware, allow_origins=ORIGENES, allow_methods=["POST", "GET", "OPTIONS"], allow_headers=["Content-Type"])
uso: dict[str, deque] = defaultdict(deque)
_modelo: dict[str, str] = {}


def proveedor() -> tuple[str, str, str]:
    if os.environ.get("GROQ_API_KEY"):
        return "groq", "https://api.groq.com/openai/v1", os.environ["GROQ_API_KEY"]
    if os.environ.get("HF_TOKEN"):
        return "hf", "https://router.huggingface.co/v1", os.environ["HF_TOKEN"]
    raise HTTPException(503, "El servidor del chat aún no tiene clave configurada (GROQ_API_KEY o HF_TOKEN).")


async def modelo(cliente: httpx.AsyncClient) -> str:
    nombre, base, clave = proveedor()
    if os.environ.get("MODELO"):
        return os.environ["MODELO"]
    if nombre in _modelo:
        return _modelo[nombre]
    preferidos = PREFERIDOS_GROQ if nombre == "groq" else PREFERIDOS_HF
    try:  # se elige el primer modelo preferido que el proveedor ofrezca hoy
        r = await cliente.get(f"{base}/models", headers={"Authorization": f"Bearer {clave}"}, timeout=20)
        disponibles = {m["id"] for m in r.json().get("data", [])}
        elegido = next((m for m in preferidos if m in disponibles), None) or next((m for m in sorted(disponibles) if "qwen" in m.lower()), preferidos[0])
    except Exception:
        elegido = preferidos[0]
    _modelo[nombre] = elegido
    return elegido


def limitar(ip: str) -> None:
    ahora, cola = time.time(), uso[ip]
    while cola and ahora - cola[0] > 86_400:
        cola.popleft()
    if len(cola) >= POR_DIA or sum(1 for t in cola if ahora - t < 60) >= POR_MINUTO:
        raise HTTPException(429, "Demasiadas preguntas seguidas. Espera un momento.")
    cola.append(ahora)


@app.get("/")
async def salud():
    try:
        nombre = proveedor()[0]
        async with httpx.AsyncClient() as c:
            return {"estado": "listo", "proveedor": nombre, "modelo": await modelo(c)}
    except HTTPException as e:
        return JSONResponse({"estado": "sin clave", "detalle": e.detail}, status_code=200)


@app.post("/v1/chat/completions")
async def completar(req: Request):
    origen = req.headers.get("origin", "")
    if origen and origen not in ORIGENES:
        raise HTTPException(403, "Origen no permitido.")
    limitar(req.headers.get("x-forwarded-for", req.client.host if req.client else "?").split(",")[0].strip())
    cuerpo = await req.json()
    mensajes = [m for m in cuerpo.get("messages", []) if m.get("role") in ("system", "user", "assistant")][-MAX_MENSAJES:]
    mensajes = [{"role": m["role"], "content": str(m.get("content", ""))} for m in mensajes]
    if not mensajes or sum(len(m["content"]) for m in mensajes) > MAX_CARACTERES:
        raise HTTPException(413, "La pregunta o el contexto son demasiado largos.")
    nombre, base, clave = proveedor()
    async with httpx.AsyncClient(timeout=90) as c:
        elegido = await modelo(c)
    datos = {"model": elegido, "messages": mensajes, "stream": True, "max_tokens": MAX_TOKENS, "temperature": 0.4}
    if nombre == "groq" and "qwen3" in elegido:
        datos["reasoning_format"] = "hidden"  # sin el razonamiento interno en la respuesta

    async def flujo():
        async with httpx.AsyncClient(timeout=120) as c:
            async with c.stream("POST", f"{base}/chat/completions", json=datos, headers={"Authorization": f"Bearer {clave}"}) as r:
                if r.status_code != 200:
                    texto = (await r.aread()).decode(errors="ignore")[:300]
                    yield f"data: {json.dumps({'error': f'{r.status_code} {texto}'})}\n\n"
                    return
                async for linea in r.aiter_lines():
                    if linea:
                        yield linea + "\n\n"
    return StreamingResponse(flujo(), media_type="text/event-stream", headers={"X-Modelo": elegido})
