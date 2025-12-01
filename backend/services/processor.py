import threading
import queue
import time
from services.language_processing import LanguageProcessingService
from services.database import DatabaseService

class BackgroundProcessor:
    """Simple in-process background worker that consumes a queue of (chat_id, message_id, text)
    and computes embedding + sentiment, then updates the database.

    This is intentionally simple for your current project setup. For production, replace
    with a proper queue (Redis/RQ/Celery) and worker processes.
    """
    def __init__(self, db_path='chat_data.db'):
        self.q = queue.Queue()
        self.stop_event = threading.Event()
        self.thread = threading.Thread(target=self._worker, daemon=True)
        self.db = DatabaseService(db_path)
        self.lp = LanguageProcessingService()

    def start(self):
        if not self.thread.is_alive():
            self.thread.start()

    def stop(self):
        self.stop_event.set()
        self.thread.join(timeout=2)

    def enqueue(self, chat_id, message_id, text):
        self.q.put((chat_id, message_id, text))

    def _worker(self):
        while not self.stop_event.is_set():
            try:
                item = self.q.get(timeout=1)
            except queue.Empty:
                continue
            try:
                chat_id, message_id, text = item
                # Compute embedding and sentiment
                embedding = self.lp.generate_embeddings([text])[0]
                sentiment = self.lp.calculate_sentiment([text])[0]
                # cluster coords left None; will be recomputed in batch reprocessing
                self.db.update_message_embedding(message_id, embedding, sentiment, None, None)
            except Exception:
                # avoid killing worker on single error
                pass
            finally:
                self.q.task_done()

# Create a module-global processor instance
_processor_instance = None

def get_processor(db_path='chat_data.db'):
    global _processor_instance
    if _processor_instance is None:
        _processor_instance = BackgroundProcessor(db_path)
        _processor_instance.start()
    return _processor_instance