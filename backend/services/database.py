import sqlite3
import sqlite_vec
import numpy as np
import uuid
from config import DATABASE_PATH, EMBEDDING_DIM
import os

class DatabaseService:
    def __init__(self, db_path=None):
        self.db_path = db_path or DATABASE_PATH
        os.makedirs(os.path.dirname(self.db_path), exist_ok=True)
        self.init_database()

    def _connect(self):
        conn = sqlite3.connect(self.db_path, check_same_thread=False)
        conn.enable_load_extension(True)
        try:
            sqlite_vec.load(conn)
        except Exception:
            # If sqlite-vec not available at runtime, we keep DB usable for non-vec operations.
            pass
        finally:
            conn.enable_load_extension(False)
        return conn

    def init_database(self):
        conn = self._connect()
        cur = conn.cursor()

        cur.execute('''
            CREATE TABLE IF NOT EXISTS chats (
                id TEXT PRIMARY KEY,
                name TEXT,
                message_count INTEGER DEFAULT 0,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        ''')

        cur.execute('''
            CREATE TABLE IF NOT EXISTS messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                message_key TEXT UNIQUE,
                chat_id TEXT NOT NULL,
                timestamp DATETIME NOT NULL,
                sender TEXT,
                message TEXT,
                sentiment REAL,
                cluster_x REAL,
                cluster_y REAL,
                cluster INTEGER,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        ''')

        cur.execute(f'''
            CREATE VIRTUAL TABLE IF NOT EXISTS message_embeddings
            USING vec0(
                id TEXT PRIMARY KEY,
                embedding FLOAT[{EMBEDDING_DIM}]
            )
        ''')

        cur.execute('''
            CREATE TABLE IF NOT EXISTS active_groups (
                group_jid TEXT PRIMARY KEY,
                chat_id TEXT NOT NULL
            )
        ''')

        cur.execute('CREATE INDEX IF NOT EXISTS idx_chat_id ON messages(chat_id)')
        cur.execute('CREATE INDEX IF NOT EXISTS idx_timestamp ON messages(timestamp)')
        cur.execute('CREATE INDEX IF NOT EXISTS idx_sender ON messages(sender)')

        conn.commit()
        conn.close()

    # -------------------------
    # Active group mapping
    # -------------------------
    def set_active_group(self, group_jid, chat_id):
        conn = self._connect()
        cur = conn.cursor()
        cur.execute('INSERT OR REPLACE INTO active_groups (group_jid, chat_id) VALUES (?, ?)', (group_jid, chat_id))
        conn.commit()
        conn.close()

    def get_chat_by_group(self, group_jid):
        conn = self._connect()
        cur = conn.cursor()
        cur.execute('SELECT chat_id FROM active_groups WHERE group_jid = ?', (group_jid,))
        row = cur.fetchone()
        conn.close()
        return row[0] if row else None

    # -------------------------
    # Chats & messages
    # -------------------------
    def create_chat(self, chat_id, name=None):
        conn = self._connect()
        cur = conn.cursor()
        cur.execute('INSERT OR IGNORE INTO chats (id, name) VALUES (?, ?)', (chat_id, name or f"Chat {chat_id}"))
        conn.commit()
        conn.close()

    def store_messages(self, chat_id, processed_data):
        """
        processed_data: list of dicts with keys:
          message_key (optional), timestamp, sender, message, sentiment, cluster_x, cluster_y, embedding
        Embeddings are upserted into message_embeddings; messages upserted into messages.
        """
        conn = self._connect()
        cur = conn.cursor()
        try:
            self.create_chat(chat_id)
            for data in processed_data:
                message_key = data.get('message_key') or str(uuid.uuid4())
                cur.execute('''
                    INSERT OR IGNORE INTO messages (message_key, chat_id, timestamp, sender, message, sentiment, cluster_x, cluster_y)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                ''', (
                    message_key, chat_id, data['timestamp'], data.get('sender', ''), data.get('message', ''),
                    data.get('sentiment'), data.get('cluster_x'), data.get('cluster_y')
                ))
                # upsert embedding as float32 blob
                emb = np.array(data.get('embedding', []), dtype=np.float32)
                try:
                    cur.execute('INSERT OR REPLACE INTO message_embeddings (id, embedding) VALUES (?, ?)', (message_key, emb.tobytes()))
                except Exception:
                    # If sqlite-vec not loaded, fallback: create a benign placeholder blob (still store message)
                    pass

            cur.execute('UPDATE chats SET message_count = (SELECT COUNT(*) FROM messages WHERE chat_id = ?) WHERE id = ?', (chat_id, chat_id))
            conn.commit()
            return True
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()

    def get_chats(self):
        conn = self._connect()
        cur = conn.cursor()
        cur.execute('SELECT id, name, message_count, created_at FROM chats ORDER BY created_at DESC')
        rows = cur.fetchall()
        conn.close()
        return [{'id': r[0], 'name': r[1], 'message_count': r[2], 'created_at': r[3]} for r in rows]

    def get_messages(self, chat_id, limit=None, since=None):
        conn = self._connect()
        cur = conn.cursor()
        query = 'SELECT message_key, timestamp, sender, message, sentiment, cluster_x, cluster_y FROM messages WHERE chat_id = ?'
        params = [chat_id]
        if since:
            query += ' AND timestamp > ?'
            params.append(since)
        query += ' ORDER BY timestamp ASC'
        if limit:
            query += ' LIMIT ?'
            params.append(int(limit))
        cur.execute(query, tuple(params))
        rows = cur.fetchall()
        conn.close()
        return [{'message_key': r[0], 'timestamp': r[1], 'sender': r[2], 'message': r[3],
                 'sentiment': r[4], 'cluster_x': r[5], 'cluster_y': r[6]} for r in rows]

    def get_chat_stats(self, chat_id):
        conn = self._connect()
        cur = conn.cursor()
        cur.execute('SELECT sender, COUNT(*) as count FROM messages WHERE chat_id = ? GROUP BY sender ORDER BY count DESC', (chat_id,))
        sender_stats = [{'sender': r[0], 'count': r[1]} for r in cur.fetchall()]
        cur.execute('SELECT COUNT(*) FROM messages WHERE chat_id = ?', (chat_id,))
        total = cur.fetchone()[0]
        cur.execute('SELECT MIN(timestamp), MAX(timestamp) FROM messages WHERE chat_id = ?', (chat_id,))
        date_range = cur.fetchone()
        conn.close()
        return {'total_messages': total, 'sender_stats': sender_stats, 'date_range': {'start': date_range[0], 'end': date_range[1]}}

    # -------------------------
    # Embedding helpers
    # -------------------------
    def get_all_embeddings_for_chat(self, chat_id):
        """
        Returns list of tuples (message_key, np.ndarray(float32))
        """
        conn = self._connect()
        cur = conn.cursor()
        cur.execute('''
            SELECT m.message_key, v.embedding
            FROM messages m
            JOIN message_embeddings v ON v.id = m.message_key
            WHERE m.chat_id = ?
            ORDER BY m.timestamp ASC
        ''', (chat_id,))
        rows = cur.fetchall()
        conn.close()
        result = []
        for key, blob in rows:
            if blob is None:
                continue
            vec = np.frombuffer(blob, dtype=np.float32)
            result.append((key, vec))
        return result

    def get_message_embedding(self, message_key):
        conn = self._connect()
        cur = conn.cursor()
        cur.execute('SELECT embedding FROM message_embeddings WHERE id = ?', (message_key,))
        row = cur.fetchone()
        conn.close()
        if not row or row[0] is None:
            return None
        return np.frombuffer(row[0], dtype=np.float32)

    def update_message_embedding(self, message_key, embedding, sentiment=None, cluster_x=None, cluster_y=None, cluster_label=None):
        conn = self._connect()
        cur = conn.cursor()
        try:
            if sentiment is not None or cluster_x is not None or cluster_y is not None or cluster_label is not None:
                # retrieve existing values to avoid overwriting with None
                cur.execute('SELECT sentiment, cluster_x, cluster_y, cluster FROM messages WHERE message_key = ?', (message_key,))
                old = cur.fetchone()
                old_sent, old_x, old_y, old_cl = (old if old else (None, None, None, None))
                cur.execute('UPDATE messages SET sentiment = ?, cluster_x = ?, cluster_y = ?, cluster = ? WHERE message_key = ?',
                            (sentiment if sentiment is not None else old_sent,
                             cluster_x if cluster_x is not None else old_x,
                             cluster_y if cluster_y is not None else old_y,
                             cluster_label if cluster_label is not None else old_cl,
                             message_key))
            # upsert embedding
            emb = np.array(embedding, dtype=np.float32)
            try:
                cur.execute('INSERT OR REPLACE INTO message_embeddings (id, embedding) VALUES (?, ?)', (message_key, emb.tobytes()))
            except Exception:
                # if vector module not loaded, ignore embedding upsert
                pass
            conn.commit()
            return True
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()

    def get_cluster_coordinates(self, chat_id):
        conn = self._connect()
        cur = conn.cursor()
        cur.execute('SELECT message_key, sender, message, cluster_x, cluster_y, sentiment FROM messages WHERE chat_id = ? AND cluster_x IS NOT NULL AND cluster_y IS NOT NULL ORDER BY timestamp', (chat_id,))
        rows = cur.fetchall()
        conn.close()
        return [{'id': r[0], 'sender': r[1], 'message': r[2], 'x': r[3], 'y': r[4], 'sentiment': r[5]} for r in rows]

    def clear_messages_for_group(self, chat_id):
        conn = self._connect()
        cur = conn.cursor()
        cur.execute('DELETE FROM message_embeddings WHERE id IN (SELECT message_key FROM messages WHERE chat_id = ?)', (chat_id,))
        cur.execute('DELETE FROM messages WHERE chat_id = ?', (chat_id,))
        conn.commit()
        conn.close()
