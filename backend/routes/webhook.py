from flask import Blueprint, request, jsonify
from datetime import datetime
from services.database import DatabaseService
from services.language_processing import LanguageProcessingService

webhook_bp = Blueprint('webhook', __name__)

db_service = DatabaseService()
lp_service = LanguageProcessingService()

active_group = None

@webhook_bp.route('/set_active_group', methods=['POST'])
def set_active_group():
    """Define o grupo ativo e limpa mensagens antigas desse grupo no banco"""
    global active_group
    data = request.json
    group_id = data.get('group_id')
    if not group_id:
        return jsonify({'error': 'group_id is required'}), 400

    active_group = group_id
    db_service.clear_messages_for_group(group_id)
    return jsonify({'status': 'active_group_set', 'group_id': group_id})


@webhook_bp.route('/events', methods=['POST'])
def events():
    """Recebe eventos da Evolution API e processa apenas novas mensagens (messages.upsert)"""
    global active_group
    if not active_group:
        return jsonify({'error': 'No active group set'}), 400

    data = request.json
    event_type = data.get('event') or data.get('type')
    payload = data.get('data', {})

    # Processa apenas eventos de mensagens novas
    if event_type != 'messages.upsert':
        return jsonify({'status': 'ignored', 'event_type': event_type})

    messages_to_process = []

    # O payload pode ter várias mensagens
    messages = payload.get('messages')
    if messages:
        for msg_data in messages:
            msg = msg_data.get('message', {})
            timestamp = datetime.fromtimestamp(msg_data.get('messageTimestamp', 0)).isoformat()
            sender = msg_data.get('pushName') or msg_data.get('key', {}).get('participant')
            content = msg.get('conversation') or msg.get('extendedTextMessage', {}).get('text', '')
            messages_to_process.append({
                'timestamp': timestamp,
                'sender': sender,
                'message': content
            })

    # Processa e armazena mensagens se houver
    if messages_to_process:
        processed = lp_service.process_chat_data(messages_to_process)
        db_service.store_messages(active_group, processed)
        return jsonify({'status': 'messages_upsert_processed', 'count': len(processed)})

    return jsonify({'status': 'no_messages_to_process'})
