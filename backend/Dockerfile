# ---- Echoes of the Wild backend image ----
FROM python:3.12-slim

# System deps: psycopg2 needs libpq; build tools for any wheels without binaries.
RUN apt-get update \
    && apt-get install -y --no-install-recommends libpq5 \
    && rm -rf /var/lib/apt/lists/*

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

COPY requirements.txt .
RUN pip install --upgrade pip && pip install -r requirements.txt

COPY . .

# Render/Railway inject $PORT. Run migrations, then start the server.
# (Drop the "alembic upgrade head &&" prefix if you prefer to migrate manually.)
EXPOSE 8000
CMD ["sh", "-c", "alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
