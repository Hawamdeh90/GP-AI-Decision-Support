from datetime import datetime
from extensions import db
from werkzeug.security import generate_password_hash, check_password_hash


class User(db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(255), unique=True, nullable=False)
    # store hashed password as string instead of binary
    password_hash = db.Column(db.String(255), nullable=False)
    # "gp", "student", or "supervisor"
    role = db.Column(db.String(20), nullable=False)
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    # A user can create many diagnoses
    diagnoses = db.relationship(
        "Diagnosis",
        back_populates="created_by",
        lazy=True,
    )

    # A user can have many training attempts (student usage of Training Mode)
    # Matches TrainingAttempt.user = db.relationship("User", back_populates="attempts")
    attempts = db.relationship(
        "TrainingAttempt",
        back_populates="user",
        lazy=True,
        cascade="all, delete-orphan",
    )

    def set_password(self, password: str) -> None:
        """Hash and store the password using Werkzeug (PBKDF2)."""
        self.password_hash = generate_password_hash(password)

    def check_password(self, password: str) -> bool:
        """Verify a given password against the stored hash."""
        if not self.password_hash:
            return False
        return check_password_hash(self.password_hash, password)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "email": self.email,
            "role": self.role,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }

    def __repr__(self) -> str:
        return f"<User id={self.id} email={self.email} role={self.role}>"
