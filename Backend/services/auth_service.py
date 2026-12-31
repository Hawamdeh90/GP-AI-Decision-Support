from extensions import db
from models.user import User
from utils.password_validator import is_strong_password
from sqlalchemy.exc import IntegrityError

class AuthError(Exception):
    def __init__(self, message: str, status_code: int = 400):
        self.message = message
        self.status_code = status_code
        super().__init__(message)

def authenticate_user(email: str, password: str) -> User:
    user = User.query.filter_by(email=email.lower().strip()).first()
    if not user or not user.check_password(password):
        raise AuthError("Invalid email or password.", 401)
    return user

def create_user(email: str, password: str, role: str) -> User:
    email = email.lower().strip()
    if role not in ("gp", "student"):
        raise AuthError("Role must be 'gp' or 'student'.")
    if not is_strong_password(password):
        raise AuthError("Password does not meet complexity requirements.", 400)
    existing = User.query.filter_by(email=email).first()
    if existing:
        raise AuthError("A user with this email already exists.", 409)
    new_user = User(email=email, role=role)
    new_user.set_password(password)
    db.session.add(new_user)
    try:
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        raise AuthError("Unable to create user due to a database error.", 500)
    return new_user
