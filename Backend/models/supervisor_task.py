# backend/models/supervisor_task.py
from datetime import datetime

from extensions import db


class SupervisorTask(db.Model):
  __tablename__ = "supervisor_tasks"

  id = db.Column(db.Integer, primary_key=True)

  # Who the task is assigned to (student user)
  student_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)

  # Who created / assigned this task (supervisor or gp)
  assigned_by_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)

  title = db.Column(db.String(255), nullable=False)
  description = db.Column(db.Text, nullable=True)

  # Simple status: "not_started", "in_progress", "completed", "overdue"
  status = db.Column(db.String(20), nullable=False, default="not_started")

  # Optional numeric progress (e.g. 0/10 cases completed)
  progress_current = db.Column(db.Integer, nullable=False, default=0)
  progress_target = db.Column(db.Integer, nullable=False, default=0)

  due_date = db.Column(db.DateTime, nullable=True)
  created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)

  # Relationships to User
  student = db.relationship("User", foreign_keys=[student_id], backref="assigned_tasks")
  assigned_by = db.relationship("User", foreign_keys=[assigned_by_id])

  def to_dict(self, include_users: bool = False):
    data = {
      "id": self.id,
      "title": self.title,
      "description": self.description,
      "status": self.status,
      "progress_current": self.progress_current,
      "progress_target": self.progress_target,
      "due_date": self.due_date.isoformat() if self.due_date else None,
      "created_at": self.created_at.isoformat() if self.created_at else None,
      "student_id": self.student_id,
      "assigned_by_id": self.assigned_by_id,
    }

    if include_users:
      data["student"] = (
        {
          "id": self.student.id,
          "email": self.student.email,
          "role": self.student.role,
        }
        if self.student
        else None
      )
      data["assigned_by"] = (
        {
          "id": self.assigned_by.id,
          "email": self.assigned_by.email,
          "role": self.assigned_by.role,
        }
        if self.assigned_by
        else None
      )

    return data
