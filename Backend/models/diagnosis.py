# backend/models/diagnosis.py
from datetime import datetime
from extensions import db


class Diagnosis(db.Model):
    __tablename__ = "diagnoses"

    id = db.Column(db.Integer, primary_key=True)

    # Which patient this diagnosis belongs to
    patient_id = db.Column(
        db.Integer,
        db.ForeignKey("patients.id"),
        nullable=False,
    )

    # Which user (GP / student) created / recorded this diagnosis
    created_by_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id"),
        nullable=True,  # allow NULL so we don't get IntegrityError
    )

    # ------------------------------------------------------------------
    # Relationships
    # ------------------------------------------------------------------

    patient = db.relationship(
        "Patient",
        back_populates="diagnoses",
    )

    created_by = db.relationship(
        "User",
        back_populates="diagnoses",
    )

    # one map-case entry per diagnosis row (if any)
    map_case = db.relationship(
        "MapCase",
        back_populates="diagnosis",
        uselist=False,
        cascade="all, delete-orphan",
    )

    # ------------------------------------------------------------------
    # Columns for diagnosis info
    # ------------------------------------------------------------------

    diagnosis_label = db.Column(db.String(120), nullable=False)
    ai_confidence = db.Column(db.Float, nullable=True)
    is_final = db.Column(db.Boolean, default=False, nullable=False)
    features_json = db.Column(db.Text, nullable=True)

    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)

    def __repr__(self) -> str:
        return f"<Diagnosis {self.diagnosis_label} for patient {self.patient_id}>"
