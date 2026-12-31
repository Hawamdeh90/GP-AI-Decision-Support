# backend/routes/admin_routes.py
from flask import Blueprint, jsonify, request
from extensions import db
from models.user import User
from models.system_settings import SystemSettings
from .auth_utils import roles_required  # 👈 relative import

admin_bp = Blueprint("admin", __name__, url_prefix="/admin")


# -------------------------------------------------------------------
# USERS & ROLES
# -------------------------------------------------------------------
@admin_bp.get("/users")
@roles_required("admin")
def list_users():
    users = User.query.order_by(User.id.asc()).all()
    data = [
        {
            "id": u.id,
            "name": getattr(u, "name", u.email.split("@")[0]),
            "email": u.email,
            "role": u.role,
            "is_active": getattr(u, "is_active", True),
        }
        for u in users
    ]
    return jsonify({"success": True, "users": data})


@admin_bp.patch("/users/<int:user_id>")
@roles_required("admin")
def update_user(user_id: int):
    """
    Body can contain: { "role": "gp|student|supervisor|admin", "is_active": bool }
    """
    user = User.query.get_or_404(user_id)
    data = request.get_json() or {}

    role = data.get("role")
    if role is not None:
        if role not in {"gp", "student", "supervisor", "admin"}:
            return jsonify({"error": "Invalid role"}), 400
        user.role = role

    if "is_active" in data:
        if not isinstance(data["is_active"], bool):
            return jsonify(error="is_active must be boolean"), 400
        user.is_active = data["is_active"]

    db.session.commit()

    return jsonify(
        {
            "success": True,
            "user": {
                "id": user.id,
                "email": user.email,
                "role": user.role,
                "is_active": getattr(user, "is_active", True),
            },
        }
    )


# -------------------------------------------------------------------
# SYSTEM SETTINGS (clinic / AI / training / privacy)
# -------------------------------------------------------------------
@admin_bp.get("/settings")
@roles_required("admin")
def get_settings():
    settings = SystemSettings.get_or_create()
    return jsonify({"success": True, "settings": settings.to_dict()})


@admin_bp.put("/settings")
@roles_required("admin")
def update_settings():
    settings = SystemSettings.get_or_create()
    data = request.get_json() or {}

    # General
    for field in [
        "clinic_name",
        "timezone",
        "default_postcode_area",
        "language",
        "training_case_pack",
    ]:
        if field in data:
            setattr(settings, field, data[field])

    # AI behaviour
    if "ai_mode" in data:
        if data["ai_mode"] != "rule_based":
            return jsonify({"error": "Invalid ai_mode"}), 400
        settings.ai_mode = data["ai_mode"]

    if "ai_confidence_threshold" in data:
        try:
            val = float(data["ai_confidence_threshold"])
        except (TypeError, ValueError):
            return jsonify({"error": "Invalid ai_confidence_threshold"}), 400
        settings.ai_confidence_threshold = max(0.0, min(1.0, val))

    if "ai_explanation_level" in data:
        if data["ai_explanation_level"] not in {"minimal", "standard", "detailed"}:
            return jsonify({"error": "Invalid ai_explanation_level"}), 400
        settings.ai_explanation_level = data["ai_explanation_level"]

    # Training toggles
    for field in [
        "training_leaderboard_enabled",
        "training_confidence_scoring",
        "anonymise_names",
        "age_band_only",
    ]:
        if field in data:
            setattr(settings, field, bool(data[field]))

    # Data retention
    if "retention_days" in data:
        try:
            days = int(data["retention_days"])
        except (TypeError, ValueError):
            return jsonify({"error": "Invalid retention_days"}), 400
        settings.retention_days = max(0, days)

    db.session.commit()

    return jsonify({"success": True, "settings": settings.to_dict()})
