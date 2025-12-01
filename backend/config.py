import os

DATABASE_PATH = os.getenv("DATABASE_PATH", "data/chat_data.db")
EVOLUTION_WEBHOOK_SECRET = os.getenv("EVOLUTION_WEBHOOK_SECRET", None)
EMBEDDING_DIM = int(os.getenv("EMBEDDING_DIM", "768"))

# Background processor settings
CLUSTERING_INTERVAL_SECONDS = int(os.getenv("CLUSTERING_INTERVAL_SECONDS", "60"))
CLUSTERING_MIN_SAMPLES = int(os.getenv("CLUSTERING_MIN_SAMPLES", "5"))
