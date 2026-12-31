from datetime import datetime
from extensions import db


class TrainingAttempt(db.Model):
    __tablename__ = "training_attempt"

    id = db.Column(db.Integer, primary_key=True)
    timestamp = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)

    # 🔗 Link to the user who did the attempt (student account)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)

    # Inverse side of relationship: must match User.attempts in models/user.py
    user = db.relationship("User", back_populates="attempts")

    # What the student entered
    student_diagnosis = db.Column(db.String(100), nullable=True)
    student_confidence = db.Column(db.Float, nullable=True)

    # What the AI produced
    ai_diagnosis = db.Column(db.String(100), nullable=True)
    ai_confidence = db.Column(db.Float, nullable=True)

    # Whether the student's diagnosis matched the AI (or the teaching “correct” flag)
    correct = db.Column(db.Boolean, default=False, nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "timestamp": self.timestamp.isoformat() if self.timestamp else None,
            "user_id": self.user_id,
            "student_diagnosis": self.student_diagnosis,
            "student_confidence": self.student_confidence,
            "ai_diagnosis": self.ai_diagnosis,
            "ai_confidence": self.ai_confidence,
            "correct": self.correct,
        }

    def __repr__(self):
        return (
            f"<TrainingAttempt id={self.id} user_id={self.user_id} "
            f"student_diagnosis={self.student_diagnosis}>"
        )
