"""Flask application factory. Run with:  python app.py"""
import logging
from pathlib import Path
from flask import Flask, abort, jsonify, send_from_directory
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from werkzeug.exceptions import HTTPException
from config import Config
from database import db


def create_app(overrides=None):
    app = Flask(__name__, static_folder=None)
    app.config.from_object(Config)
    if overrides:
        app.config.update(overrides)
    CORS(app, resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}})
    db.init_app(app)
    jwt = JWTManager(app)

    from routes import assessment, athlete, auth, leaderboard, reports, workout
    for module in (auth, athlete, assessment, leaderboard, reports, workout):
        app.register_blueprint(module.bp)

    with app.app_context():
        import models  # noqa: F401  (registers tables)
        db.create_all()  # creates instance/sportiq.db on first run

    @app.get("/api/health")
    def health():
        return jsonify({"status": "ok"})

    frontend_dist = Path(__file__).resolve().parent.parent / "frontend" / "dist"

    @app.get("/")
    def frontend_index():
        if not (frontend_dist / "index.html").is_file():
            abort(404, description="Frontend build not found. Run `npm run build` in frontend/.")
        return send_from_directory(frontend_dist, "index.html")

    @app.get("/<path:filename>")
    def frontend_file(filename):
        if filename == "api" or filename.startswith("api/"):
            abort(404)

        if (frontend_dist / filename).is_file():
            return send_from_directory(frontend_dist, filename)

        if Path(filename).suffix:
            abort(404)

        if (frontend_dist / "index.html").is_file():
            return send_from_directory(frontend_dist, "index.html")
        abort(404, description="Frontend build not found. Run `npm run build` in frontend/.")

    # JSON errors everywhere, so the frontend never has to parse HTML error pages.
    @jwt.unauthorized_loader
    def _missing(msg): return jsonify({"error": "Please log in to continue."}), 401
    @jwt.invalid_token_loader
    def _invalid(msg): return jsonify({"error": "Your session is invalid. Please log in again."}), 401
    @jwt.expired_token_loader
    def _expired(h, p): return jsonify({"error": "Your session expired. Please log in again."}), 401

    @app.errorhandler(HTTPException)
    def _http(e): return jsonify({"error": e.description}), e.code

    @app.errorhandler(Exception)
    def _unexpected(e):
        logging.exception("Unhandled error")
        db.session.rollback()
        return jsonify({"error": "Something went wrong on the server."}), 500

    return app


if __name__ == "__main__":
    create_app().run(host="0.0.0.0", port=5000, debug=True)
