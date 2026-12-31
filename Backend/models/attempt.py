from datetime import datetime
from extensions import db

class Attempt(db.Model):
    __tablename__ = "attempts"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)

    age = db.Column(db.Integer, nullable=True)
    sex = db.Column(db.String(10), nullable=True)
    temperature = db.Column(db.Float, nullable=True)
    symptoms_json = db.Column(db.Text, nullable=True)

    trainee_diagnosis = db.Column(db.String(100), nullable=False)
    trainee_confidence = db.Column(db.Float, nullable=True)

    ai_diagnosis = db.Column(db.String(100), nullable=False)
    ai_confidence = db.Column(db.Float, nullable=True)

    is_match = db.Column(db.Boolean, default=False)
    match_score = db.Column(db.Float, nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    user = db.relationship("User", back_populates="attempts")

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "age": self.age,
            "sex": self.sex,
            "temperature": self.temperature,
            "symptoms_json": self.symptoms_json,
            "trainee_diagnosis": self.trainee_diagnosis,
            "trainee_confidence": self.trainee_confidence,
            "ai_diagnosis": self.ai_diagnosis,
            "ai_confidence": self.ai_confidence,
            "is_match": self.is_match,
            "match_score": self.match_score,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
