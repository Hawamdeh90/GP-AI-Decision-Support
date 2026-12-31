"""Flask application factory and local demonstration entry point."""
import os
from pathlib import Path
from flask import Flask, jsonify, request, g, send_from_directory
from flask_jwt_extended import verify_jwt_in_request, get_jwt_identity
from config import Config
from extensions import db, jwt
from routes import register_routes
from models.user import User

DIST = Path(__file__).resolve().parent.parent / "Frontend" / "dist"
STAFF = {"gp", "supervisor", "admin"}

def create_app(overrides=None):
    app = Flask(__name__, static_folder=None)
    app.config.from_object(Config)
    if overrides:
        app.config.update(overrides)
    db.init_app(app)
    jwt.init_app(app)
    register_routes(app)
    # Every API blueprint is protected server-side, independent of client routes.
    @app.before_request
    def secure_api():
        endpoint = request.endpoint or ""
        if "." not in endpoint:
            return None
        if request.method in {"POST", "PUT", "PATCH", "DELETE"}:
            origin = request.headers.get("Origin")
            allowed = {request.host_url.rstrip("/"), "http://127.0.0.1:5173", "http://localhost:5173"}
            if origin and origin not in allowed:
                return jsonify(error="Untrusted request origin"), 403
            if not request.is_json and endpoint != "auth.logout" and request.method != "DELETE":
                return jsonify(error="JSON request required"), 415
            if request.is_json and endpoint != "auth.logout" and request.method != "DELETE" and not isinstance(request.get_json(silent=True), dict):
                return jsonify(error="JSON object required"), 400
        if endpoint in {"auth.login", "auth.logout"}:
            return None
        verify_jwt_in_request()
        try:
            user = db.session.get(User, int(get_jwt_identity()))
        except (TypeError, ValueError):
            user = None
        if user is None or not user.is_active:
            return jsonify(error="Inactive or invalid account"), 401
        g.current_user = user
        namespace = endpoint.split(".")[0]
        if namespace in {"patients", "diagnoses", "map", "analytics", "models"} or endpoint == "training.record_diagnosis":
            if user.role not in STAFF:
                return jsonify(error="Forbidden"), 403
        if namespace == "supervisor" or endpoint == "training.student_performance":
            if user.role not in {"supervisor", "admin"}:
                return jsonify(error="Forbidden"), 403
        if namespace == "admin" and user.role != "admin":
            return jsonify(error="Forbidden"), 403
        return None

    @app.after_request
    def response_headers(response):
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "no-referrer"
        if request.blueprint or request.path.startswith("/api"):
            response.headers["Cache-Control"] = "no-store"
        return response

    @app.get("/health")
    def health():
        return {"status":"ok","scope":"educational-demo"}

    @app.errorhandler(400)
    def bad_request(_):
        return jsonify(error="Invalid request"), 400

    @app.errorhandler(404)
    def not_found(_):
        return jsonify(error="Not found"), 404

    @app.get("/")
    @app.get("/<path:path>")
    def frontend(path=""):
        if path == "api" or path.startswith("api/"):
            return jsonify(error="Not found"), 404
        if path and (DIST / path).is_file() and (DIST / path).resolve().is_relative_to(DIST.resolve()):
            return send_from_directory(DIST, path)
        if (DIST / "index.html").is_file():
            return send_from_directory(DIST, "index.html")
        return jsonify(message="Build Frontend or run Vite. See README."), 200

    return app

app = create_app()

if __name__ == "__main__":
    from seeds import seed_demo
    with app.app_context():
        db.create_all()
        seed_demo()
    app.run(host="127.0.0.1", port=int(os.getenv("PORT", "5000")), debug=False)
