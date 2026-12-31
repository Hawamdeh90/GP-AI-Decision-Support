from functools import wraps
from flask import jsonify
from flask_jwt_extended import verify_jwt_in_request, get_jwt

def role_required(role_name):
    def wrapper(fn):
        @wraps(fn)
        def decorator(*args, **kwargs):
            verify_jwt_in_request()
            claims = get_jwt()
            if "role" not in claims or claims["role"] != role_name:
                return jsonify({"error": "Forbidden: Insufficient permissions"}), 403
            return fn(*args, **kwargs)
        return decorator
    return wrapper
