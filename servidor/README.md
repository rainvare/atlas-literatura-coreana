---
title: Atlas chat
emoji: 📚
colorFrom: green
colorTo: red
sdk: docker
app_port: 7860
pinned: false
license: other
short_description: Puente del chat del Atlas de la literatura coreana
---

# Atlas · chat

Puente entre la web del [Atlas de la literatura coreana](https://rainvare.github.io/atlas-literatura-coreana/) y un modelo abierto (Qwen o Llama en Groq, o Hugging Face Inference Providers).

La clave del proveedor se guarda como **secreto del Space** y nunca llega al navegador. Configuración (Settings → Variables and secrets):

- `GROQ_API_KEY`: clave gratuita de https://console.groq.com (recomendada), o
- `HF_TOKEN`: token de Hugging Face con permiso para Inference Providers.

Opcionales: `MODELO` para fijar un modelo y `ORIGENES` para los sitios autorizados (por defecto, rainvare.github.io).

Límites por visitante: 12 preguntas por minuto y 150 por día; contexto máximo de 30.000 caracteres.
