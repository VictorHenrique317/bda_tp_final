# server.py
from flask import Flask, jsonify
from flask_cors import CORS

# Import our services and routes
from routes.messages import messages_bp
from routes.embeddings import embeddings_bp
from routes.webhook import webhook_bp

app = Flask(__name__)
CORS(app)

# Register blueprints
app.register_blueprint(messages_bp, url_prefix='/api/messages')
app.register_blueprint(embeddings_bp, url_prefix='/api/embeddings')
app.register_blueprint(webhook_bp, url_prefix='/api/webhook')

@app.route('/api/health', methods=['GET'])
def health_check():
    return jsonify({'status': 'OK', 'message': 'WhatsApp Chat Backend is running'})

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5002, debug=True)
