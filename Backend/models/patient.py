# backend/models/patient.py

from datetime import datetime
from extensions import db


class Patient(db.Model):
    __tablename__ = "patients"

    # --------------------
    # Core identifiers
    # --------------------
    id = db.Column(db.Integer, primary_key=True)

    first_name = db.Column(db.String(120), nullable=False)
    last_name = db.Column(db.String(120), nullable=False)

    # --------------------
    # Demographics
    # --------------------
    age = db.Column(db.Integer, nullable=True)
    sex = db.Column(db.String(20), nullable=True)  # Male / Female / Other

    postcode = db.Column(db.String(32), nullable=True)
    notes = db.Column(db.Text, nullable=True)

    # --------------------
    # Educational / history field
    # --------------------
    # Stored as comma-separated text (simple & SQLite-safe)
    past_diagnoses_json = db.Column(db.Text, nullable=True)

    # --------------------
    # Metadata
    # --------------------
    created_at = db.Column(
        db.DateTime,
        default=datetime.utcnow,
        nullable=False,
    )

    # --------------------
    # Relationships
    # --------------------
    diagnoses = db.relationship(
        "Diagnosis",
        back_populates="patient",
        cascade="all, delete-orphan",
        lazy=True,
    )

    # --------------------
    # Serialization helper
    # --------------------
    def to_dict(self) -> dict:
        full_name = f"{self.first_name} {self.last_name}".strip()

        return {
            "id": self.id,
            "first_name": self.first_name,
            "last_name": self.last_name,
            "full_name": full_name,
            "age": self.age,
            "sex": self.sex,
            "postcode": self.postcode,
            "notes": self.notes,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "past_diagnoses": (
                [d.strip() for d in self.past_diagnoses_json.split(",") if d.strip()]
                if self.past_diagnoses_json
                else []
            ),
        }