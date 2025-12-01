from flask import Blueprint, request, jsonify
from services.database import DatabaseService

groups_bp = Blueprint('groups', __name__)
db = DatabaseService()

@groups_bp.route('/set_active', methods=['POST'])
def set_active():
    data = request.get_json() or {}
    group_jid = data.get('group_jid')
    chat_id = data.get('chat_id')
    if not group_jid or not chat_id:
        return jsonify({'error': 'group_jid and chat_id required'}), 400
    db.set_active_group(group_jid, chat_id)
    return jsonify({'status': 'ok', 'group_jid': group_jid, 'chat_id': chat_id})
