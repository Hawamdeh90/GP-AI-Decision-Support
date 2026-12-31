# backend/models/system_settings.py
from datetime import datetime
from extensions import db


class SystemSettings(db.Model):
    __tablename__ = "system_settings"

    id = db.Column(db.Integer, primary_key=True, default=1)
    # General
    clinic_name = db.Column(db.String(120), default="Demo GP Practice")
    timezone = db.Column(db.String(64), default="Europe/London")
    default_postcode_area = db.Column(db.String(16), default="CF10")
    language = db.Column(db.String(8), default="en")  # future EN/AR

    # AI behaviour
    ai_mode = db.Column(db.String(32), default="rule_based")  # rule_based / ml_logreg / ml_rf
    ai_confidence_threshold = db.Column(db.Float, default=0.6)
    ai_explanation_level = db.Column(db.String(16), default="standard")  # minimal / standard / detailed

    # Training configuration
    training_leaderboard_enabled = db.Column(db.Boolean, default=True)
    training_confidence_scoring = db.Column(db.Boolean, default=True)
    training_case_pack = db.Column(db.String(64), default="respiratory_focus")

    # Data & privacy
    retention_days = db.Column(db.Integer, default=365)
    anonymise_names = db.Column(db.Boolean, default=True)
    age_band_only = db.Column(db.Boolean, default=True)

    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(
        db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow
    )

    @staticmethod
    def get_or_create() -> "SystemSettings":
        """Always return the single settings row."""
        settings = SystemSettings.query.get(1)
        if not settings:
            settings = SystemSettings(id=1)
            db.session.add(settings)
            db.session.commit()
        return settings

    def to_dict(self):
        return {
            "clinic_name": self.clinic_name,
            "timezone": self.timezone,
            "default_postcode_area": self.default_postcode_area,
            "language": self.language,
            "ai_mode": self.ai_mode,
            "ai_confidence_threshold": self.ai_confidence_threshold,
            "ai_explanation_level": self.ai_explanation_level,
            "training_leaderboard_enabled": self.training_leaderboard_enabled,
            "training_confidence_scoring": self.training_confidence_scoring,
            "training_case_pack": self.training_case_pack,
            "retention_days": self.retention_days,
            "anonymise_names": self.anonymise_names,
            "age_band_only": self.age_band_only,
        }
