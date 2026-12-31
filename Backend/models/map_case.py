# backend/models/map_case.py
from datetime import datetime
from extensions import db


class MapCase(db.Model):
    __tablename__ = "map_cases"

    id = db.Column(db.Integer, primary_key=True)
    diagnosis_id = db.Column(db.Integer, db.ForeignKey("diagnoses.id"), nullable=False)
    disease_label = db.Column(db.String(100), nullable=False)
    lat = db.Column(db.Float, nullable=False)
    lng = db.Column(db.Float, nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    # Inverse relationship: matches Diagnosis.map_case
    diagnosis = db.relationship("Diagnosis", back_populates="map_case")

    def to_dict(self):
        return {
            "id": self.id,
            "diagnosis_id": self.diagnosis_id,
            "disease_label": self.disease_label,
            "lat": self.lat,
            "lng": self.lng,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
