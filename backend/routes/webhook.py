from flask import Blueprint, request, jsonify
from services.database import DatabaseService
from services.language_processing import LanguageProcessingService
from services.background import get_background_processor
import datetime
import uuid

webhook_bp = Blueprint('webhook', __name__)
db = DatabaseService()
lp = LanguageProcessingService()
bg = get_background_processor()

@webhook_bp.route('/receive', methods=['POST'])
def receive():
    data = request.get_json() or {}

    try:
        # Robust extraction of messages array (Evolution can wrap payloads)
        payload = data.get('data') or data
        messages = payload.get('messages') if isinstance(payload, dict) else None
        if not messages and isinstance(data, dict) and 'messages' in data:
            messages = data['messages']
        if not messages:
            return jsonify({'status': 'no_messages'}), 200

        processed_bulk = []
        for m in messages:
            msg = m.get('message') or m
            key = msg.get('key') or {}
            group_jid = key.get('remoteJid') or msg.get('remoteJid') or m.get('remoteJid')

            if not group_jid:
                continue

            chat_id = db.get_chat_by_group(group_jid)
            if not chat_id:
                # Not mapped; skip
                continue

            sender = m.get('pushName') or msg.get('pushName') or key.get('participant') or msg.get('from') or 'unknown'

            # message content may appear under different keys
            content = ''
            if isinstance(msg.get('message'), dict):
                message_body = msg['message']
                content = message_body.get('conversation') or message_body.get('extendedTextMessage', {}).get('text') or ''
            else:
                content = msg.get('message') or ''

            ts_raw = m.get('messageTimestamp') or msg.get('messageTimestamp') or msg.get('timestamp')
            if ts_raw:
                try:
                    timestamp = datetime.datetime.fromtimestamp(int(ts_raw)).isoformat()
                except Exception:
                    timestamp = datetime.datetime.utcnow().isoformat()
            else:
                timestamp = datetime.datetime.utcnow().isoformat()

            message_key = key.get('id') or msg.get('id') or str(uuid.uuid4())
            sentiment = lp.calculate_sentiment(content)

            processed_bulk.append({
                'message_key': message_key,
                'timestamp': timestamp,
                'sender': sender,
                'message': content,
                'sentiment': sentiment,
                'chat_id': chat_id
            })

        # store messages quickly (no embedding yet) and enqueue embedding work
        for p in processed_bulk:
            db.store_messages(p['chat_id'], [{
                'message_key': p['message_key'],
                'timestamp': p['timestamp'],
                'sender': p['sender'],
                'message': p['message'],
                'sentiment': p['sentiment'],
                'embedding': [0.0]*int(EMBEDDING_DIM) if 'EMBEDDING_DIM' in globals() else [0.0]*768
            }])
            bg.enqueue_message_for_embedding(p['chat_id'], p['message_key'], p['message'])

        return jsonify({'status': 'processed', 'count': len(processed_bulk)}), 200

    except Exception as e:
        return jsonify({'error': str(e)}), 500
