# backend/routes/analytics.py
from datetime import date, datetime, timedelta

from flask import Blueprint, jsonify, request, Response
from sqlalchemy import func

from extensions import db
from models.patient import Patient
from models.diagnosis import Diagnosis
from models.training_attempt import TrainingAttempt

# used for geocodable coverage (postcode centroid dictionary)
from routes.map import POSTCODE_CENTROIDS


analytics_bp = Blueprint("analytics", __name__, url_prefix="/analytics")


def _parse_range(range_key: str):
    """Return (start_datetime_or_None, label) for overview-v2."""
    key = (range_key or "all").lower().strip()
    now = datetime.utcnow()

    if key in ("7", "7d", "7days", "last7"):
        return now - timedelta(days=7), "Last 7 days"
    if key in ("30", "30d", "30days", "last30"):
        return now - timedelta(days=30), "Last 30 days"
    return None, "All time"


def _postcode_prefix(pc: str):
    """
    Basic postcode prefix extraction for Cardiff-style postcodes (CF10, CF24, etc).
    """
    if not pc:
        return None
    pc = pc.strip().upper()
    token = pc.split()[0]  # first part before space

    # For CF10 / CF24 style, keep 4 chars
    if (
        len(token) >= 4
        and token[:2] == "CF"
        and token[2].isdigit()
        and token[3].isdigit()
    ):
        return token[:4]

    # Otherwise keep first 3
    return token[:3]


def _count_past_diagnoses_from_patients():
    """
    Count diagnosis frequency from Patient.past_diagnoses_json (comma-separated list).
    Returns rows sorted desc by count:
      [{"diagnosis": "COVID-19", "count": 3}, ...]
    """
    freq = {}
    patients = Patient.query.all()
    for p in patients:
        raw = (p.past_diagnoses_json or "").strip()
        if not raw:
            continue
        parts = [x.strip() for x in raw.split(",") if x.strip()]
        for label in parts:
            freq[label] = freq.get(label, 0) + 1

    rows = [{"diagnosis": k, "count": int(v)} for k, v in freq.items()]
    rows.sort(key=lambda x: x["count"], reverse=True)
    return rows


def _total_past_diagnosis_entries():
    """
    Total number of diagnosis entries across all Patient.past_diagnoses_json lists.
    Example:
      Patient A: "Flu, UTI" -> 2
      Patient B: "COVID-19" -> 1
      total = 3
    """
    total = 0
    patients = Patient.query.all()
    for p in patients:
        raw = (p.past_diagnoses_json or "").strip()
        if not raw:
            continue
        parts = [x.strip() for x in raw.split(",") if x.strip()]
        total += len(parts)
    return int(total)


# ---------------------------------------
# ✅ /analytics/stats (used by Analytics page)
# ---------------------------------------
@analytics_bp.get("/stats")
def analytics_stats():
    total_patients = db.session.query(func.count(Patient.id)).scalar() or 0
    total_diagnosis_rows = db.session.query(func.count(Diagnosis.id)).scalar() or 0

    # training stats
    total_attempts = TrainingAttempt.query.count()
    correct_attempts = TrainingAttempt.query.filter_by(correct=True).count()
    accuracy = round((correct_attempts / total_attempts * 100), 2) if total_attempts else 0.0

    avg_conf_row = db.session.query(func.avg(TrainingAttempt.student_confidence)).one()
    avg_student_conf = float(avg_conf_row[0] or 0.0)
    avg_student_conf = round(avg_student_conf, 1)

    # postcode coverage
    with_postcode = (
        db.session.query(func.count(Patient.id))
        .filter(Patient.postcode.isnot(None))
        .filter(Patient.postcode != "")
        .scalar()
        or 0
    )

    geocodable = 0
    for p in Patient.query.all():
        pref = _postcode_prefix(p.postcode or "")
        if pref and pref in POSTCODE_CENTROIDS:
            geocodable += 1

    pct_postcode = round((with_postcode / total_patients * 100), 1) if total_patients else 0.0
    pct_geocodable = round((geocodable / total_patients * 100), 1) if total_patients else 0.0

    # diagnosis frequency from patient history (map-style)
    past_diag_freq = _count_past_diagnoses_from_patients()

    # diagnosis frequency from Diagnosis table (if/when you use it)
    diag_rows = (
        db.session.query(Diagnosis.diagnosis_label, func.count(Diagnosis.id))
        .group_by(Diagnosis.diagnosis_label)
        .all()
    )
    diagnosis_table_freq = [
        {"diagnosis": (label or "Unknown"), "count": int(count or 0)}
        for label, count in diag_rows
    ]
    diagnosis_table_freq.sort(key=lambda x: x["count"], reverse=True)

    return jsonify({
        "success": True,
        "totals": {
            "total_patients": total_patients,
            "total_diagnoses": total_diagnosis_rows,
            "training_attempts": total_attempts,
            "accuracy": accuracy,
            "avg_student_confidence": avg_student_conf,
        },
        "data_quality": {
            "pct_with_postcode": pct_postcode,
            "pct_geocodable": pct_geocodable,
            "pct_with_timestamp": 100.0,
        },
        "diagnosis_frequency": {
            "from_patient_history": past_diag_freq[:12],
            "from_diagnosis_table": diagnosis_table_freq[:12],
        },
        "generated_at": datetime.utcnow().isoformat(),
    })


# ---------------------------------------
# Legacy overview endpoint
# ---------------------------------------
@analytics_bp.get("/overview")
def overview_legacy():
    total_patients = db.session.query(func.count(Patient.id)).scalar() or 0
    total_diagnoses = db.session.query(func.count(Diagnosis.id)).scalar() or 0

    total_attempts = TrainingAttempt.query.count()
    correct_attempts = TrainingAttempt.query.filter_by(correct=True).count()
    accuracy = round((correct_attempts / total_attempts * 100), 2) if total_attempts else 0.0

    avg_conf_row = db.session.query(func.avg(TrainingAttempt.student_confidence)).one()
    avg_student_conf = float(avg_conf_row[0] or 0.0)
    avg_student_conf = round(avg_student_conf, 1)

    return jsonify({
        "success": True,
        "total_patients": total_patients,
        "total_diagnoses": total_diagnoses,
        "training_attempts": total_attempts,
        "accuracy": accuracy,
        "avg_student_confidence": avg_student_conf,
    })


# ---------------------------------------
# Overview v2 – powers React OverviewPage
# ---------------------------------------
@analytics_bp.get("/overview-v2")
def overview_v2():
    range_key = request.args.get("range", "all")
    start_dt, range_label = _parse_range(range_key)

    # Totals (all-time)
    total_patients = db.session.query(func.count(Patient.id)).scalar() or 0

    # We'll set total_diagnoses AFTER we choose diagnosis source (table vs patient history)
    total_diagnoses_from_table = db.session.query(func.count(Diagnosis.id)).scalar() or 0

    total_attempts = TrainingAttempt.query.count()
    correct_attempts = TrainingAttempt.query.filter_by(correct=True).count()
    accuracy = round((correct_attempts / total_attempts * 100), 2) if total_attempts else 0.0

    avg_conf_row = db.session.query(func.avg(TrainingAttempt.student_confidence)).one()
    avg_student_conf = float(avg_conf_row[0] or 0.0)
    avg_student_conf = round(avg_student_conf, 1)

    # Range-filtered queries
    patient_q = Patient.query
    attempt_q = TrainingAttempt.query

    if start_dt:
        patient_q = patient_q.filter(Patient.created_at >= start_dt)
        attempt_q = attempt_q.filter(TrainingAttempt.timestamp >= start_dt)

    # Patient growth – cumulative by day
    base_growth_q = db.session.query(func.date(Patient.created_at), func.count(Patient.id))
    if start_dt:
        base_growth_q = base_growth_q.filter(Patient.created_at >= start_dt)

    growth_rows = (
        base_growth_q.group_by(func.date(Patient.created_at))
        .order_by(func.date(Patient.created_at))
        .all()
    )

    cumulative = 0
    patient_growth = []
    for day, count in growth_rows:
        cumulative += int(count or 0)
        patient_growth.append({
            "date": day.isoformat() if isinstance(day, date) else str(day),
            "cumulative_count": cumulative,
        })

    # ------------------------------------------------------------
    # Diagnosis frequency:
    # Prefer Diagnosis table; fallback to Patient.past_diagnoses_json
    # ------------------------------------------------------------
    diagnosis_source = "diagnosis_table"

    diagnosis_q = (
        db.session.query(Diagnosis.diagnosis_label, func.count(Diagnosis.id))
        .join(Patient, Diagnosis.patient_id == Patient.id)
    )
    if start_dt:
        diagnosis_q = diagnosis_q.filter(Patient.created_at >= start_dt)

    diag_rows = diagnosis_q.group_by(Diagnosis.diagnosis_label).all()

    diagnosis_frequency = [
        {"diagnosis": (label or "Unknown"), "count": int(count or 0)}
        for label, count in diag_rows
    ]
    diagnosis_frequency.sort(key=lambda x: x["count"], reverse=True)

    # Fallback if Diagnosis table has no rows (or no rows in selected range)
    if not diagnosis_frequency:
        diagnosis_source = "patient_history"
        diagnosis_frequency = _count_past_diagnoses_from_patients()

    diagnosis_frequency_top = diagnosis_frequency[:8]

    # ✅ Make Total diagnoses consistent with the chosen source
    if diagnosis_source == "diagnosis_table":
        total_diagnoses = int(total_diagnoses_from_table)
    else:
        total_diagnoses = _total_past_diagnosis_entries()

    # Training performance (range-aware)
    range_attempts = attempt_q.count()
    range_correct = attempt_q.filter(TrainingAttempt.correct == True).count()
    range_incorrect = max(range_attempts - range_correct, 0)

    training_performance = {
        "total": range_attempts,
        "correct": range_correct,
        "incorrect": range_incorrect,
    }

    # Recent activity (latest items)
    recent_patients = Patient.query.order_by(Patient.created_at.desc()).limit(5).all()
    recent_patients_payload = [{
        "id": p.id,
        "full_name": f"{p.first_name} {p.last_name}".strip(),
        "postcode": p.postcode,
        "created_at": p.created_at.isoformat() if p.created_at else None,
    } for p in recent_patients]

    recent_attempts = TrainingAttempt.query.order_by(TrainingAttempt.timestamp.desc()).limit(5).all()
    recent_attempts_payload = [{
        "id": a.id,
        "timestamp": a.timestamp.isoformat() if a.timestamp else None,
        "student_diagnosis": a.student_diagnosis,
        "student_confidence": a.student_confidence,
        "ai_diagnosis": a.ai_diagnosis,
        "ai_confidence": a.ai_confidence,
        "correct": bool(a.correct),
    } for a in recent_attempts]

    # Data quality / coverage
    with_postcode = (
        db.session.query(func.count(Patient.id))
        .filter(Patient.postcode.isnot(None))
        .filter(Patient.postcode != "")
        .scalar()
        or 0
    )

    geocodable = 0
    for p in Patient.query.all():
        pref = _postcode_prefix(p.postcode or "")
        if pref and pref in POSTCODE_CENTROIDS:
            geocodable += 1

    pct_postcode = round((with_postcode / total_patients * 100), 1) if total_patients else 0.0
    pct_geocodable = round((geocodable / total_patients * 100), 1) if total_patients else 0.0
    pct_timestamp = 100.0

    data_quality = {
        "pct_with_postcode": pct_postcode,
        "pct_geocodable": pct_geocodable,
        "pct_with_timestamp": pct_timestamp,
    }

    model_info = {
        "model_name": "Educational rule-based diagnosis engine",
        "version": "v1.0",
        "last_updated": datetime.utcnow().date().isoformat(),
        "notes": "Symptom + temperature + age-aware logic producing normalised heuristic scores across labels. Not for clinical use.",
    }

    HIGH_RISK = {"Pneumonia", "COVID-19", "Appendicitis", "Kidney Infection (Pyelonephritis)"}
    MED_RISK = {"Influenza", "Asthma", "UTI", "Gastroenteritis", "Bronchitis"}

    high = 0
    med = 0
    low = 0
    for d in diagnosis_frequency:
        name = d["diagnosis"]
        c = d["count"]
        if name in HIGH_RISK:
            high += c
        elif name in MED_RISK:
            med += c
        else:
            low += c

    risk_summary = {"high": high, "medium": med, "low": low}

    return jsonify({
        "success": True,
        "range": range_key,
        "range_label": range_label,
        "totals": {
            "total_patients": total_patients,
            "total_diagnoses": total_diagnoses,
            "training_attempts": total_attempts,
            "accuracy": accuracy,
            "avg_student_confidence": avg_student_conf,
        },
        "patient_growth": patient_growth,
        "training_performance": training_performance,
        "diagnosis_source": diagnosis_source,
        "diagnosis_frequency": diagnosis_frequency_top,
        "recent_activity": {
            "patients": recent_patients_payload,
            "attempts": recent_attempts_payload,
        },
        "data_quality": data_quality,
        "model_info": model_info,
        "risk_summary": risk_summary,
        "generated_at": datetime.utcnow().isoformat(),
    })


# ---------------------------------------
# Export endpoints (CSV / JSON)
# ---------------------------------------
@analytics_bp.get("/export/overview.json")
def export_overview_json():
    total_patients = db.session.query(func.count(Patient.id)).scalar() or 0
    total_diagnoses = db.session.query(func.count(Diagnosis.id)).scalar() or 0
    total_attempts = TrainingAttempt.query.count()
    correct_attempts = TrainingAttempt.query.filter_by(correct=True).count()
    accuracy = round((correct_attempts / total_attempts * 100), 2) if total_attempts else 0.0

    return jsonify({
        "exported_at": datetime.utcnow().isoformat(),
        "total_patients": total_patients,
        "total_diagnoses": total_diagnoses,
        "training_attempts": total_attempts,
        "accuracy": accuracy,
    })


@analytics_bp.get("/export/overview.csv")
def export_overview_csv():
    total_patients = db.session.query(func.count(Patient.id)).scalar() or 0
    total_diagnoses = db.session.query(func.count(Diagnosis.id)).scalar() or 0
    total_attempts = TrainingAttempt.query.count()
    correct_attempts = TrainingAttempt.query.filter_by(correct=True).count()
    accuracy = round((correct_attempts / total_attempts * 100), 2) if total_attempts else 0.0

    csv_text = "metric,value\n"
    csv_text += f"total_patients,{total_patients}\n"
    csv_text += f"total_diagnoses,{total_diagnoses}\n"
    csv_text += f"training_attempts,{total_attempts}\n"
    csv_text += f"accuracy,{accuracy}\n"

    return Response(
        csv_text,
        mimetype="text/csv",
        headers={"Content-Disposition": "attachment; filename=overview_export.csv"},
    )
