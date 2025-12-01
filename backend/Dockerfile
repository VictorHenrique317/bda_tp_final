FROM python:3.11-slim

RUN apt-get update && apt-get install -y build-essential libsqlite3-dev gcc git \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY requirements.txt .

RUN pip install --no-cache-dir -r requirements.txt

COPY . .

ENV PYTHONUNBUFFERED=1
ENV FLASK_APP=app.py
ENV FLASK_RUN_HOST=0.0.0.0
ENV FLASK_RUN_PORT=5002

CMD ["gunicorn", "--bind", "0.0.0.0:5002", "app:create_app()"]
