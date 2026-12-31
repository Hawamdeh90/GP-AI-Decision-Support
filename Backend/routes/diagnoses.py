# backend/routes/diagnoses.py

from flask import Blueprint, request, jsonify
from extensions import db
from models.diagnosis import Diagnosis
from models.patient import Patient
from models.map_case import MapCase
from routes.map import POSTCODE_CENTROIDS, postcode_prefix
from flask_jwt_extended import jwt_required, get_jwt_identity

diagnoses_bp = Blueprint("diagnoses", __name__, url_prefix="/diagnoses")


def maybe_create_map_case(diagnosis: Diagnosis, patient: Patient):
    """
    Create ONE MapCase for a diagnosis if:
    - patient has postcode
    - postcode prefix exists in POSTCODE_CENTROIDS
    - diagnosis does not already have a map case
    """
    if not patient or not patient.postcode:
        return

    if diagnosis.map_case is not None:
        return

    prefix = postcode_prefix(patient.postcode)
    if not prefix:
        return

    centroid = POSTCODE_CENTROIDS.get(prefix)
    if not centroid:
        return

    mc = MapCase(
        diagnosis_id=diagnosis.id,
        disease_label=diagnosis.diagnosis_label,
        lat=float(centroid["lat"]),
        lng=float(centroid["lng"]),
    )
    db.session.add(mc)


@diagnoses_bp.post("")
@jwt_required(optional=True)
def create_diagnosis():
    data = request.get_json() or {}

    patient_id = data.get("patient_id")
    diagnosis_label = (data.get("diagnosis_label") or "").strip()

    if not patient_id or not diagnosis_label:
        return jsonify({
            "success": False,
            "message": "patient_id and diagnosis_label are required"
        }), 400

    patient = Patient.query.get(patient_id)
    if not patient:
        return jsonify({"success": False, "message": "Patient not found"}), 404

    # resolve user id safely (optional)
    created_by_id = None
    identity = get_jwt_identity()
    if isinstance(identity, int):
        created_by_id = identity
    elif isinstance(identity, str):
        try:
            created_by_id = int(identity)
        except Exception:
            created_by_id = None
    elif isinstance(identity, dict):
        for k in ["id", "user_id", "sub"]:
            if k in identity:
                try:
                    created_by_id = int(identity[k])
                    break
                except Exception:
                    pass

    diagnosis = Diagnosis(
        patient_id=patient.id,
        created_by_id=created_by_id,
        diagnosis_label=diagnosis_label,
        ai_confidence=data.get("ai_confidence"),
        is_final=bool(data.get("is_final", False)),
        features_json=data.get("features_json"),
    )

    db.session.add(diagnosis)
    db.session.flush()  # ensures diagnosis.id exists

    # ✅ KEY: create map case right here
    maybe_create_map_case(diagnosis, patient)

    db.session.commit()

    return jsonify({
        "success": True,
        "diagnosis": {
            "id": diagnosis.id,
            "patient_id": diagnosis.patient_id,
            "diagnosis_label": diagnosis.diagnosis_label,
            "created_at": diagnosis.created_at.isoformat() if diagnosis.created_at else None,
        }
    }), 201
