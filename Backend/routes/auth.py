from flask import Blueprint, request, jsonify, g
from flask_jwt_extended import create_access_token, set_access_cookies, unset_jwt_cookies, jwt_required
from models.user import User

auth_bp = Blueprint("auth", __name__, url_prefix="/auth")

@auth_bp.post("/login")
def login():
    data = request.get_json(silent=True) or {}
    email, password = data.get("email"), data.get("password")
    if not isinstance(email, str) or not isinstance(password, str) or not email.strip() or not password or len(password)>256:
        return jsonify(error="Email and password are required"), 400
    user = User.query.filter_by(email=email.strip().lower()).first()
    if not user or not user.is_active or not user.check_password(password):
        return jsonify(error="Invalid email or password"), 401
    token = create_access_token(identity=str(user.id), additional_claims={"role": user.role})
    response = jsonify(id=user.id, email=user.email, role=user.role)
    set_access_cookies(response, token)
    return response

@auth_bp.post("/logout")
@jwt_required()
def logout():
    response = jsonify(success=True)
    unset_jwt_cookies(response)
    return response

@auth_bp.get("/me")
def me():
    user = g.current_user
    return jsonify(id=user.id, email=user.email, role=user.role)
