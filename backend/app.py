from flask import Flask, jsonify
from flask_cors import CORS
from routes.messages import messages_bp
from routes.embeddings import embeddings_bp
from routes.webhook import webhook_bp
from routes.groups import groups_bp
from services.background import get_background_processor

def create_app():
    app = Flask(__name__)
    CORS(app)

    # Register blueprints
    app.register_blueprint(messages_bp, url_prefix="/api/messages")
    app.register_blueprint(embeddings_bp, url_prefix="/api/embeddings")
    app.register_blueprint(webhook_bp, url_prefix="/api/webhook")
    app.register_blueprint(groups_bp, url_prefix="/api/groups")

    @app.route("/api/health")
    def health_check():
        return jsonify({"status": "OK", "message": "WhatsApp Chat Backend is running"})

    # Start background worker (idempotent)
    get_background_processor().start()

    return app

if __name__ == "__main__":
    app = create_app()
    app.run(host="0.0.0.0", port=5002, debug=True)
