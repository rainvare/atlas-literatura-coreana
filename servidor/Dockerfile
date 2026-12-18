FROM python:3.12-slim
RUN useradd -m -u 1000 usuario
WORKDIR /app
COPY --chown=usuario requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY --chown=usuario app.py .
USER usuario
EXPOSE 7860
CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "7860"]
