# backend/routes/supervisor.py
from flask import Blueprint, jsonify
from sqlalchemy import func, case

from extensions import db
from models.user import User
from models.training_attempt import TrainingAttempt

supervisor_bp = Blueprint("supervisor", __name__, url_prefix="/supervisor")


# --------------------------------------------------------------------
# Helper: pick a "supervisor" user to act as assigned_by
# --------------------------------------------------------------------
def _get_supervisor_fallback():
    """Return any user with role supervisor/gp (for demo / reporting only)."""
    sup = User.query.filter(User.role.in_(["supervisor", "gp"])).first()
    return sup


# --------------------------------------------------------------------
# Helper: aggregate stats for all users with attempts (SQL GROUP BY user_id)
# --------------------------------------------------------------------
def _all_student_stats():
    """
    Returns a list of (user, stats_dict) for every account that has at least
    one TrainingAttempt.

    stats_dict has:
      - total_attempts
      - correct_attempts
      - accuracy
      - avg_confidence
      - red_flags
    """

    # 👉 We derive users directly from TrainingAttempt JOIN User,
    # so ONLY users with attempts appear. No placeholders any more.
    rows = (
        db.session.query(
            User,
            func.count(TrainingAttempt.id).label("total_attempts"),
            func.sum(
                case(
                    (TrainingAttempt.correct == True, 1),
                    else_=0,
                )
            ).label("correct_attempts"),
            func.avg(TrainingAttempt.student_confidence).label("avg_confidence"),
            func.sum(
                case(
                    (TrainingAttempt.ai_diagnosis == "Sepsis", 1),
                    else_=0,
                )
            ).label("red_flags"),
        )
        .join(TrainingAttempt, TrainingAttempt.user_id == User.id)
        .filter(User.role == "student")
        .group_by(User.id)
        .order_by(User.email.asc())
        .all()
    )

    result = []
    for user, total_attempts, correct_attempts, avg_confidence, red_flags in rows:
        total = int(total_attempts or 0)
        correct = int(correct_attempts or 0)
        avg_conf = float(avg_confidence or 0.0)
        red_flag_count = int(red_flags or 0)

        accuracy = (correct / total * 100.0) if total > 0 else 0.0

        stats = {
            "total_attempts": total,
            "correct_attempts": correct,
            "accuracy": round(accuracy, 1),
            "avg_confidence": round(avg_conf, 1) if total > 0 else 0.0,
            "red_flags": red_flag_count,
        }

        result.append((user, stats))

    return result


# --------------------------------------------------------------------
# 1) /supervisor/students/performance
# --------------------------------------------------------------------
@supervisor_bp.get("/students/performance")
def students_performance():
    # No JWT required here – this endpoint is read-only analytics.
    data = []
    for student, stats in _all_student_stats():
        data.append(
            {
                "student": {
                    "id": student.id,
                    "email": student.email,
                    "role": student.role,
                },
                "stats": stats,
            }
        )

    return jsonify({"success": True, "students": data})


# --------------------------------------------------------------------
# 2) /supervisor/leaderboard
# --------------------------------------------------------------------
@supervisor_bp.get("/leaderboard")
def leaderboard():
    entries = []
    for student, stats in _all_student_stats():
        entries.append(
            {
                "student": {
                    "id": student.id,
                    "email": student.email,
                },
                "total_attempts": stats["total_attempts"],
                "correct_attempts": stats["correct_attempts"],
                "accuracy": stats["accuracy"],
            }
        )

    # sort by accuracy desc, then attempts desc
    entries.sort(key=lambda e: (e["accuracy"], e["total_attempts"]), reverse=True)

    return jsonify({"success": True, "leaderboard": entries})


# --------------------------------------------------------------------
# 3) /supervisor/review-queue
#    (recent incorrect attempts)
# --------------------------------------------------------------------
@supervisor_bp.get("/review-queue")
def review_queue():
    rows = (
        TrainingAttempt.query
        .filter(TrainingAttempt.correct == False)  # noqa: E712
        .order_by(TrainingAttempt.timestamp.desc())
        .limit(50)
        .all()
    )

    items = []
    for a in rows:
        student = User.query.get(a.user_id) if a.user_id else None
        items.append(
            {
                "attempt_id": a.id,
                "timestamp": a.timestamp.isoformat() if a.timestamp else None,
                "student": {
                    "id": student.id if student else None,
                    "email": student.email if student else None,
                },
                "student_diagnosis": a.student_diagnosis,
                "student_confidence": a.student_confidence,
                "ai_diagnosis": a.ai_diagnosis,
                "ai_confidence": a.ai_confidence,
                "correct": bool(a.correct),
            }
        )

    return jsonify({"success": True, "items": items})


# --------------------------------------------------------------------
# 4) /supervisor/tasks
#    – dynamic “virtual” tasks generated from stats
# --------------------------------------------------------------------
@supervisor_bp.get("/tasks")
def tasks():
    supervisor = _get_supervisor_fallback()

    all_stats = _all_student_stats()
    tasks_out = []
    fake_id = 1

    for student, stats in all_stats:
        # Task 1: reach 10 attempts
        target_attempts = 10
        status = "completed" if stats["total_attempts"] >= target_attempts else "in_progress"

        tasks_out.append(
            {
                "id": fake_id,
                "title": "Complete 10 training attempts",
                "description": "Build confidence by working through at least 10 AI-assisted training cases.",
                "status": status,
                "progress_current": stats["total_attempts"],
                "progress_target": target_attempts,
                "due_date": None,
                "created_at": None,
                "student_id": student.id,
                "assigned_by_id": supervisor.id if supervisor else None,
                "student": {
                    "id": student.id,
                    "email": student.email,
                    "role": student.role,
                },
                "assigned_by": (
                    {
                        "id": supervisor.id,
                        "email": supervisor.email,
                        "role": supervisor.role,
                    }
                    if supervisor
                    else None
                ),
            }
        )
        fake_id += 1

        # Task 2: improve accuracy to 70%
        target_acc = 15.0
        status2 = "completed" if stats["total_attempts"] >= target_acc else "in_progress"

        tasks_out.append(
            {
                "id": fake_id,
                "title": "Complete 15 reflective comparisons",
                "description": "Compare your initial judgment with the heuristic; agreement is not correctness.",
                "status": status2,
                "progress_current": stats["total_attempts"],
                "progress_target": target_acc,
                "due_date": None,
                "created_at": None,
                "student_id": student.id,
                "assigned_by_id": supervisor.id if supervisor else None,
                "student": {
                    "id": student.id,
                    "email": student.email,
                    "role": student.role,
                },
                "assigned_by": (
                    {
                        "id": supervisor.id,
                        "email": supervisor.email,
                        "role": supervisor.role,
                    }
                    if supervisor
                    else None
                ),
            }
        )
        fake_id += 1

    return jsonify({"success": True, "tasks": tasks_out})
