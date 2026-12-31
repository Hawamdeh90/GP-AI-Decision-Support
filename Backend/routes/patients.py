# backend/routes/patients.py

from flask import Blueprint, jsonify, request
from sqlalchemy import or_

from extensions import db
from models.patient import Patient

# All routes live under /patients
patients_bp = Blueprint("patients", __name__, url_prefix="/patients")


def _apply_search(query):
    """Apply optional search by name or postcode (?q=...)."""
    q = request.args.get("q", "").strip()
    if not q:
        return query

    like = f"%{q}%"
    return query.filter(
        or_(
            Patient.first_name.ilike(like),
            Patient.last_name.ilike(like),
            Patient.postcode.ilike(like),
        )
    )


def _normalise_sex(sex_value):
    """
    Accept flexible input from the frontend and normalise it
    to clear stored values for the database.
    """
    sex_raw = (sex_value or "").strip().lower()

    if sex_raw in ("m", "male"):
        return "Male"
    if sex_raw in ("f", "female"):
        return "Female"
    if sex_raw in ("o", "other"):
        return "Other"

    return None


def _clean_past_diagnoses(past_diagnoses):
    """
    Convert frontend list input into clean comma-separated text
    for SQLite-safe storage.
    """
    if not isinstance(past_diagnoses, list):
        return ""

    cleaned = [
        item.strip()
        for item in past_diagnoses
        if isinstance(item, str) and item.strip()
    ]
    return ",".join(cleaned)


# ----------------------------------------------------------------------
# List patients (used by Patients page left-hand table)
# ----------------------------------------------------------------------
@patients_bp.get("")   # handles /patients
@patients_bp.get("/")  # handles /patients/
def list_patients():
    """
    Return ALL patients in the dataset (no per-GP filter) so the small
    educational cohort is visible regardless of who is logged in.
    Supports optional ?q= search by name/postcode.
    """
    query = Patient.query.order_by(Patient.created_at.desc())
    query = _apply_search(query)

    patients = query.all()
    return jsonify([p.to_dict() for p in patients])


# ----------------------------------------------------------------------
# Get single patient (used when clicking a row in the table)
# ----------------------------------------------------------------------
@patients_bp.get("/<int:patient_id>")
def get_patient(patient_id: int):
    patient = Patient.query.get_or_404(patient_id)
    return jsonify(patient.to_dict())


# ----------------------------------------------------------------------
# Create new patient (right-hand form)
# ----------------------------------------------------------------------
@patients_bp.post("")   # POST /patients
@patients_bp.post("/")  # POST /patients/
def create_patient():
    data = request.get_json(silent=True) or {}

    first_name = (data.get("first_name") or "").strip()
    last_name = (data.get("last_name") or "").strip()
    age = data.get("age")
    postcode = (data.get("postcode") or "").strip()
    notes = (data.get("notes") or "").strip()
    sex = _normalise_sex(data.get("sex"))

    if not first_name or not last_name:
        return jsonify({"error": "First name and last name are required."}), 400

    try:
        age_int = int(age)
    except (TypeError, ValueError):
        return jsonify({"error": "Age must be an integer."}), 400

    if age_int < 0 or age_int > 120:
        return jsonify({"error": "Age must be between 0 and 120."}), 400

    if sex is None:
        return jsonify(
            {"error": "Sex must be Male, Female, Other, or M/F/O."}
        ), 400

    patient = Patient(
        first_name=first_name,
        last_name=last_name,
        age=age_int,
        sex=sex,
        postcode=postcode,
        notes=notes,
    )

    patient.past_diagnoses_json = _clean_past_diagnoses(
        data.get("past_diagnoses")
    )

    db.session.add(patient)
    db.session.commit()

    return jsonify(patient.to_dict()), 201


# ----------------------------------------------------------------------
# Update existing patient
# ----------------------------------------------------------------------
@patients_bp.put("/<int:patient_id>")
def update_patient(patient_id: int):
    patient = Patient.query.get_or_404(patient_id)
    data = request.get_json(silent=True) or {}

    if "first_name" in data:
        patient.first_name = (data.get("first_name") or "").strip()

    if "last_name" in data:
        patient.last_name = (data.get("last_name") or "").strip()

    if "age" in data:
        try:
            age_int = int(data.get("age"))
        except (TypeError, ValueError):
            return jsonify({"error": "Age must be an integer."}), 400

        if age_int < 0 or age_int > 120:
            return jsonify({"error": "Age must be between 0 and 120."}), 400

        patient.age = age_int

    if "sex" in data:
        sex = _normalise_sex(data.get("sex"))
        if sex is None:
            return jsonify(
                {"error": "Sex must be Male, Female, Other, or M/F/O."}
            ), 400
        patient.sex = sex

    if "postcode" in data:
        patient.postcode = (data.get("postcode") or "").strip()

    if "notes" in data:
        patient.notes = (data.get("notes") or "").strip()

    if "past_diagnoses" in data:
        patient.past_diagnoses_json = _clean_past_diagnoses(
            data.get("past_diagnoses")
        )

    if not patient.first_name or not patient.last_name:
        return jsonify({"error": "First name and last name are required."}), 400

    db.session.commit()
    return jsonify(patient.to_dict())


# ----------------------------------------------------------------------
# Delete patient
# ----------------------------------------------------------------------
@patients_bp.delete("/<int:patient_id>")
def delete_patient(patient_id: int):
    patient = Patient.query.get_or_404(patient_id)
    db.session.delete(patient)
    db.session.commit()
    return jsonify({"success": True})