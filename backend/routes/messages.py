from flask import Blueprint, request, jsonify
from services.database import DatabaseService
from services.language_processing import LanguageProcessingService
from utils.parser import parse_whatsapp_chat
import uuid
from services.background import get_background_processor

messages_bp = Blueprint('messages', __name__)
db = DatabaseService()
lp = LanguageProcessingService()
bg = get_background_processor()

@messages_bp.route('/chats', methods=['GET'])
def get_chats():
    try:
        chats = db.get_chats()
        return jsonify(chats)
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@messages_bp.route('/<chat_id>', methods=['GET'])
def get_messages(chat_id):
    try:
        limit = request.args.get('limit', type=int)
        since = request.args.get('since')
        messages = db.get_messages(chat_id, limit=limit, since=since)
        return jsonify(messages)
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@messages_bp.route('/<chat_id>/stats', methods=['GET'])
def get_chat_stats(chat_id):
    try:
        stats = db.get_chat_stats(chat_id)
        return jsonify(stats)
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@messages_bp.route('', methods=['POST'])
def upload_chat():
    try:
        if 'file' not in request.files:
            return jsonify({'error': 'No file provided'}), 400
        file = request.files['file']
        if file.filename == '':
            return jsonify({'error': 'No file selected'}), 400
        content = file.read().decode('utf-8')
        parsed = parse_whatsapp_chat(content)

        # create chat id
        chat_id = f"chat_{uuid.uuid4().hex[:12]}"
        db.create_chat(chat_id, name=f"Chat {chat_id}")

        # build processed input
        to_process = []
        for m in parsed:
            mkey = str(uuid.uuid4())
            to_process.append({'message_key': mkey, 'timestamp': m['timestamp'], 'sender': m['sender'], 'message': m['message']})

        # process: compute embeddings, sentiment, clusters (initial)
        processed = lp.process_chat_data(to_process)

        # store all messages + embeddings
        db.store_messages(chat_id, processed)

        # Optionally enqueue per-message clustering updates via background (we already stored embeddings)
        for p in processed:
            bg.enqueue_message_for_embedding(chat_id, p['message_key'], p['message'])

        return jsonify({'success': True, 'chat_id': chat_id, 'message_count': len(parsed)})
    except Exception as e:
        return jsonify({'error': str(e)}), 500
