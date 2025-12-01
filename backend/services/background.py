import threading
import time
import queue
from services.language_processing import LanguageProcessingService
from services.database import DatabaseService
from config import CLUSTERING_INTERVAL_SECONDS, CLUSTERING_MIN_SAMPLES

class BackgroundProcessor:
    def __init__(self):
        self.db = DatabaseService()
        self.lp = LanguageProcessingService()
        self.msg_queue = queue.Queue()   # items: (chat_id, message_key, text)
        self.chats_to_cluster = set()
        self.stop_event = threading.Event()
        self.thread = threading.Thread(target=self._run, daemon=True)

    def start(self):
        if not self.thread.is_alive():
            self.thread.start()

    def stop(self):
        self.stop_event.set()
        self.thread.join(timeout=2)

    def enqueue_message_for_embedding(self, chat_id, message_key, text):
        self.msg_queue.put((chat_id, message_key, text))
        self.chats_to_cluster.add(chat_id)

    def _run(self):
        last_cluster_time = 0
        while not self.stop_event.is_set():
            # process up to 16 messages quickly
            try:
                for _ in range(16):
                    chat_id, message_key, text = self.msg_queue.get_nowait()
                    try:
                        emb = self.lp.generate_embeddings([text])[0].astype('float32')
                        sentiment = self.lp.calculate_sentiment(text)
                        self.db.update_message_embedding(message_key, emb, sentiment=sentiment)
                    except Exception:
                        pass
                    finally:
                        self.msg_queue.task_done()
            except queue.Empty:
                pass

            now = time.time()
            if now - last_cluster_time >= CLUSTERING_INTERVAL_SECONDS:
                # run clustering for chats that need it
                to_run = list(self.chats_to_cluster)
                for chat in to_run:
                    try:
                        all_embs = self.db.get_all_embeddings_for_chat(chat)
                        if len(all_embs) >= CLUSTERING_MIN_SAMPLES:
                            keys, vecs = zip(*all_embs)
                            coords = self.lp.generate_clusters([v.tolist() for v in vecs])
                            if coords and len(coords) == len(keys):
                                for key, coord in zip(keys, coords):
                                    # update cluster_x, cluster_y, cluster label
                                    self.db.update_message_embedding(key, vecs[0].tolist(), cluster_x=coord['x'], cluster_y=coord['y'], cluster_label=coord['cluster'])
                        # whether we ran or not, remove chat from pending set
                        self.chats_to_cluster.discard(chat)
                    except Exception:
                        # ignore individual chat errors
                        self.chats_to_cluster.discard(chat)
                        continue
                last_cluster_time = now

            time.sleep(1)

# singleton instance
_processor = None

def get_background_processor():
    global _processor
    if _processor is None:
        _processor = BackgroundProcessor()
    return _processor
