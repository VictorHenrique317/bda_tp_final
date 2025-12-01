from flask import Blueprint, request, jsonify
from services.database import DatabaseService
from services.language_processing import LanguageProcessingService

embeddings_bp = Blueprint('embeddings', __name__)
db = DatabaseService()
lp = LanguageProcessingService()

@embeddings_bp.route('/search', methods=['POST'])
def search_messages():
    try:
        data = request.get_json() or {}
        query = data.get('query')
        chat_id = data.get('chat_id')
        limit = int(data.get('limit', 10))
        if not query or not chat_id:
            return jsonify({'error': 'Query and chat_id are required'}), 400

        # generate embedding
        q_emb = lp.generate_embeddings([query])[0].astype('float32')

        # fetch all embeddings for chat and compute cosine similarity in Python
        rows = db.get_all_embeddings_for_chat(chat_id)
        if not rows:
            return jsonify([])

        # compute cosine distances
        import numpy as np
        keys = [r[0] for r in rows]
        vecs = np.stack([r[1] for r in rows], axis=0)  # (N, dim)
        q = q_emb.reshape(1, -1)
        # cosine similarity:
        def cosine_sim(a, b):
            a_norm = np.linalg.norm(a, axis=1)
            b_norm = np.linalg.norm(b, axis=1)
            denom = a_norm * b_norm
            denom[denom == 0] = 1e-8
            return (a @ b.T).flatten() / denom

        sims = cosine_sim(vecs, q)  # higher -> more similar
        idx = sims.argsort()[::-1][:limit]

        results = []
        messages = db.get_messages(chat_id)
        msg_map = {m['message_key']: m for m in messages}
        for i in idx:
            key = keys[int(i)]
            m = msg_map.get(key, {})
            results.append({
                'id': key,
                'timestamp': m.get('timestamp'),
                'sender': m.get('sender'),
                'message': m.get('message'),
                'score': float(sims[int(i)])
            })

        return jsonify(results)
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@embeddings_bp.route('/<chat_id>/clusters', methods=['GET'])
def get_clusters(chat_id):
    try:
        clusters = db.get_cluster_coordinates(chat_id)
        return jsonify(clusters)
    except Exception as e:
        return jsonify({'error': str(e)}), 500
