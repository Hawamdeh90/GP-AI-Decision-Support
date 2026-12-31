# backend/routes/training.py
from flask import Blueprint, request, jsonify
from extensions import db
from models.training_attempt import TrainingAttempt
from models.user import User
from models.patient import Patient
from models.diagnosis import Diagnosis

from typing import Dict, List, Any
import math
from sqlalchemy import func, case  # for aggregation and conditional sums
from flask_jwt_extended import jwt_required, get_jwt_identity

training_bp = Blueprint("training", __name__, url_prefix="/training")

# -------------------------------------------------------------------
# ✅ Educational model for GP diagnosis training (18 diagnoses)
# -------------------------------------------------------------------

ALL_SYMPTOMS = [
    "fever",
    "cough",
    "fatigue",
    "shortness_of_breath",
    "chest_pain",
    "headache",
    "nausea",
    "vomiting",
    "diarrhea",       # US spelling for consistency with frontend state
    "diarrhoea",      # UK spelling, also accepted
    "abdominal_pain",
    "frequent_urination",
    "painful_urination",
    "high_blood_pressure",
    "blurred_vision",
    "wheezing",
    "runny_nose",
    "sore_throat",
    "muscle_aches",
]

SYMPTOM_LABELS: Dict[str, str] = {
    "fever": "Fever",
    "cough": "Cough",
    "fatigue": "Fatigue",
    "shortness_of_breath": "Shortness of breath",
    "chest_pain": "Chest pain",
    "headache": "Headache",
    "nausea": "Nausea",
    "vomiting": "Vomiting",
    "diarrhea": "Diarrhoea",
    "diarrhoea": "Diarrhoea",
    "abdominal_pain": "Abdominal pain",
    "frequent_urination": "Frequent urination",
    "painful_urination": "Painful urination",
    "high_blood_pressure": "High blood pressure",
    "blurred_vision": "Blurred vision",
    "wheezing": "Wheezing",
    "runny_nose": "Runny nose",
    "sore_throat": "Sore throat",
    "muscle_aches": "Muscle aches",
}


def label_symptom(key: str) -> str:
    return SYMPTOM_LABELS.get(key, key.replace("_", " ").capitalize())


DiagnosisDef = Dict[str, Any]

DIAGNOSES: Dict[str, DiagnosisDef] = {
    # Respiratory / infectious
    "Influenza": {
        "primary": ["fever", "cough", "sore_throat", "muscle_aches", "fatigue"],
        "secondary": ["runny_nose", "headache"],
        "fever_related": True,
        "age_risk": "all",
        "about": (
            "Influenza (flu) is a viral respiratory infection commonly presenting "
            "with fever, cough, sore throat, muscle aches and systemic symptoms."
        ),
    },
    "Pneumonia": {
        "primary": ["fever", "cough", "shortness_of_breath", "chest_pain"],
        "secondary": ["fatigue"],
        "fever_related": True,
        "age_risk": "older",
        "about": (
            "Pneumonia is an infection of the lung parenchyma, typically causing "
            "fever, cough, breathlessness and pleuritic chest pain."
        ),
    },
    "Bronchitis": {
        "primary": ["cough", "fatigue"],
        "secondary": ["fever"],
        "fever_related": False,
        "age_risk": "all",
        "about": (
            "Acute bronchitis is inflammation of the bronchi, most often presenting "
            "with a persistent cough following a viral infection."
        ),
    },
    "COVID-19": {
        "primary": ["fever", "cough", "fatigue"],
        "secondary": ["shortness_of_breath", "headache", "muscle_aches"],
        "fever_related": True,
        "age_risk": "adult",
        "about": (
            "COVID-19 is a viral respiratory illness with variable severity. "
            "Typical features include fever, cough and systemic symptoms such as fatigue."
        ),
    },
    "Common Cold": {
        "primary": ["runny_nose", "sore_throat", "cough"],
        "secondary": ["headache", "fatigue"],
        "fever_related": False,
        "age_risk": "all",
        "about": (
            "The common cold is a self-limiting upper respiratory tract infection, "
            "usually presenting with nasal congestion, runny nose, sore throat and cough."
        ),
    },
    "Sinusitis": {
        "primary": ["headache", "runny_nose"],
        "secondary": ["sore_throat", "cough", "fever"],
        "fever_related": False,
        "age_risk": "adult",
        "about": (
            "Acute sinusitis is inflammation of the paranasal sinuses, causing "
            "facial pain or pressure, nasal discharge and sometimes fever."
        ),
    },
    "Otitis Media": {
        "primary": ["fever"],
        "secondary": [],
        "fever_related": True,
        "age_risk": "young",
        "about": (
            "Otitis media is a middle ear infection, most common in children, "
            "typically presenting with ear pain, irritability and fever."
        ),
    },
    "Allergic Rhinitis": {
        "primary": ["runny_nose"],
        "secondary": ["sore_throat", "cough"],
        "fever_related": False,
        "age_risk": "all",
        "about": (
            "Allergic rhinitis is an IgE-mediated response to allergens, causing "
            "itchy or runny nose, sneezing and nasal congestion without fever."
        ),
    },

    # Gastrointestinal / abdominal
    "Gastroenteritis": {
        "primary": ["diarrhea", "vomiting", "abdominal_pain"],
        "secondary": ["fever"],
        "fever_related": True,
        "age_risk": "all",
        "about": (
            "Gastroenteritis is inflammation of the stomach and intestines, usually "
            "causing diarrhoea, vomiting, abdominal pain and sometimes fever."
        ),
    },
    "Appendicitis": {
        "primary": ["abdominal_pain", "fever"],
        "secondary": ["nausea", "vomiting"],
        "fever_related": True,
        "age_risk": "young",
        "about": (
            "Appendicitis is inflammation of the appendix, classically presenting "
            "with progressively worsening lower abdominal pain, nausea and fever."
        ),
    },

    # Urological
    "UTI": {
        "primary": ["frequent_urination", "painful_urination", "abdominal_pain"],
        "secondary": ["fever"],
        "fever_related": True,
        "age_risk": "female_adult",
        "about": (
            "Urinary tract infection (UTI) commonly presents with dysuria, urinary "
            "frequency and suprapubic discomfort; fever suggests upper tract involvement."
        ),
    },
    "Kidney Infection (Pyelonephritis)": {
        "primary": ["fever"],
        "secondary": ["frequent_urination", "painful_urination", "abdominal_pain"],
        "fever_related": True,
        "age_risk": "adult",
        "about": (
            "Pyelonephritis is an infection of the renal pelvis, typically causing "
            "fever, flank or loin pain and systemic unwellness, often with UTI symptoms."
        ),
    },

    # Neurological
    "Migraine": {
        "primary": ["headache", "nausea"],
        "secondary": ["vomiting"],
        "fever_related": False,
        "age_risk": "young",
        "about": (
            "Migraine is a recurrent primary headache disorder often associated with "
            "nausea, vomiting and sensitivity to light or sound."
        ),
    },

    # Endocrine / metabolic
    "Diabetes": {
        "primary": ["frequent_urination"],
        "secondary": ["fatigue"],
        "fever_related": False,
        "age_risk": "older",
        "about": (
            "Type 2 diabetes often presents insidiously with thirst, frequent "
            "urination, fatigue and incidental hyperglycaemia."
        ),
    },

    # Cardiovascular / chronic respiratory
    "Hypertension": {
        "primary": ["high_blood_pressure"],
        "secondary": ["headache", "blurred_vision", "chest_pain"],
        "fever_related": False,
        "age_risk": "older",
        "about": (
            "Hypertension is persistently elevated blood pressure which is often "
            "asymptomatic but may cause headache, visual disturbance or chest discomfort."
        ),
    },
    "Asthma": {
        "primary": ["wheezing", "shortness_of_breath", "cough"],
        "secondary": ["chest_pain"],
        "fever_related": False,
        "age_risk": "young",
        "about": (
            "Asthma is a chronic inflammatory airway disease characterised by "
            "reversible airflow obstruction causing wheeze, breathlessness and cough."
        ),
    },

    # Red-flag / systemic / functional
    "Sepsis": {
        "primary": ["fever"],
        "secondary": [],
        "fever_related": True,
        "age_risk": "all",
        "about": (
            "Sepsis is life-threatening organ dysfunction due to a dysregulated "
            "host response to infection. It should be suspected in unwell patients "
            "with fever and signs of systemic compromise."
        ),
        "red_flag": True,
    },
    "Anxiety / Panic Attack": {
        "primary": ["shortness_of_breath", "chest_pain"],
        "secondary": ["headache"],
        "fever_related": False,
        "age_risk": "young",
        "about": (
            "Panic attacks can present with acute chest tightness, breathlessness, "
            "palpitations and a sense of impending doom in the absence of physical disease."
        ),
    },
}

# -------------------------------------------------------------------
# Utility helpers
# -------------------------------------------------------------------


def _normalise_symptoms(raw_symptoms: Any) -> List[str]:
    """
    Normalise incoming symptoms to our internal keys.
    Accepts:
      - list[str]
      - dict[str, bool]
    """
    normalised: List[str] = []

    if isinstance(raw_symptoms, dict):
        for key, value in raw_symptoms.items():
            if bool(value):
                key_str = str(key).strip().lower().replace(" ", "_")
                normalised.append(key_str)
    elif isinstance(raw_symptoms, list):
        for item in raw_symptoms:
            if isinstance(item, str):
                key_str = item.strip().lower().replace(" ", "_")
                normalised.append(key_str)

    # Keep only symptoms we recognise (including both diarrhoea/diarrhea)
    filtered = []
    for s in normalised:
        if s in ALL_SYMPTOMS:
            filtered.append(s)
        elif s == "diarrhoea":
            filtered.append("diarrhea")

    return filtered


def _age_band(age: Any) -> str:
    try:
        a = float(age)
    except (TypeError, ValueError):
        return "unknown"

    if a < 16:
        return "child"
    if a < 40:
        return "young"
    if a < 65:
        return "adult"
    return "older"


def _softmax(scores: Dict[str, float]) -> Dict[str, float]:
    """Convert raw scores to probabilities via softmax for a nice spread."""
    max_s = max(scores.values())
    exps = {k: math.exp(v - max_s) for k, v in scores.items()}
    total = sum(exps.values())
    return {k: v / total for k, v in exps.items()}


def resolve_current_user():
    """
    Robustly resolve the current User from whatever was stored in JWT identity.
    Handles:
      - int id
      - "3" (string id)
      - "email@example.com"
      - {"id": ..}, {"user_id": ..}, {"sub": ..}, {"email": ..}, {"username": ..}
    """
    identity = get_jwt_identity()
    if identity is None:
        return None

    if isinstance(identity, dict):
        for key in ["id", "user_id", "uid", "sub"]:
            if key in identity and identity[key] is not None:
                try:
                    return User.query.get(int(identity[key]))
                except (TypeError, ValueError):
                    pass

        for key in ["email", "username"]:
            if key in identity and identity[key]:
                email = str(identity[key])
                return User.query.filter_by(email=email).first()

        return None

    if isinstance(identity, int):
        return User.query.get(identity)

    if isinstance(identity, str):
        ident = identity.strip()
        if "@" in ident:
            return User.query.filter_by(email=ident).first()
        try:
            return User.query.get(int(ident))
        except (TypeError, ValueError):
            return None

    return None


def _append_past_diagnosis(patient: Patient, label: str) -> None:
    """
    Keep Patient.past_diagnoses_json aligned with recorded diagnoses (optional).
    - Stores comma-separated unique list (case-sensitive to preserve labels)
    """
    label = (label or "").strip()
    if not label:
        return

    existing = (patient.past_diagnoses_json or "").strip()
    if not existing:
        patient.past_diagnoses_json = label
        return

    parts = [x.strip() for x in existing.split(",") if x.strip()]
    if label in parts:
        return

    parts.append(label)
    patient.past_diagnoses_json = ", ".join(parts)


# -------------------------------------------------------------------
# Core AI logic
# -------------------------------------------------------------------


def mock_ai_predict(payload: Dict[str, Any]) -> Dict[str, Any]:
    """
    Enhanced rules-based 'AI' for training mode.
    """
    raw_symptoms = payload.get("symptoms", []) or []
    symptoms = _normalise_symptoms(raw_symptoms)
    s = set(symptoms)

    age = payload.get("age")
    temperature = payload.get("temperature")
    band = _age_band(age)

    scores: Dict[str, float] = {}
    matched_symptoms: Dict[str, List[str]] = {}

    for diag, info in DIAGNOSES.items():
        score = 1.0
        matched: List[str] = []

        primary = info.get("primary", [])
        secondary = info.get("secondary", [])

        for sym in primary:
            if sym in s:
                score += 2.5
                matched.append(sym)

        for sym in secondary:
            if sym in s:
                score += 1.2
                matched.append(sym)

        if info.get("fever_related") and isinstance(temperature, (int, float)):
            if temperature >= 38.0 and "fever" in s:
                score += 1.5

        risk = info.get("age_risk")
        if risk == "older" and band == "older":
            score += 1.2
        elif risk == "young" and band in {"young", "child"}:
            score += 0.8
        elif risk == "adult" and band in {"adult", "older"}:
            score += 0.6
        elif risk == "female_adult":
            if band in {"adult", "older"}:
                score += 0.4

        if info.get("red_flag") and "fever" in s:
            score += 0.8

        scores[diag] = score
        matched_symptoms[diag] = matched

    probs = _softmax(scores)
    ai_diag = max(probs, key=probs.get)
    ai_conf = round(probs[ai_diag] * 100, 1)

    explanation = _build_explanation(
        ai_diag=ai_diag,
        probs=probs,
        matched_symptoms=matched_symptoms,
        selected_symptoms=list(s),
        age_band_value=band,
        temperature=temperature,
    )

    return {
        "diagnosis": ai_diag,
        "confidence": ai_conf,
        "probabilities": probs,
        "explanation": explanation,
    }


def _build_explanation(
    *,
    ai_diag: str,
    probs: Dict[str, float],
    matched_symptoms: Dict[str, List[str]],
    selected_symptoms: List[str],
    age_band_value: str,
    temperature: Any,
) -> Dict[str, Any]:
    """Create a rich explanation object for the frontend."""
    diag_info = DIAGNOSES.get(ai_diag, {})
    about_text = diag_info.get("about", "")

    matched_for_ai = matched_symptoms.get(ai_diag, [])
    matched_labels = [label_symptom(s) for s in matched_for_ai]

    alt_sorted = sorted(
        ((d, p) for d, p in probs.items() if d != ai_diag),
        key=lambda kv: kv[1],
        reverse=True,
    )
    top_alts = alt_sorted[:3]

    common_symptoms: List[Dict[str, Any]] = []
    for sym in selected_symptoms:
        involved_diags = [
            d
            for d, info in DIAGNOSES.items()
            if sym in info.get("primary", []) or sym in info.get("secondary", [])
        ]
        if len(involved_diags) >= 2:
            common_symptoms.append(
                {"symptom": label_symptom(sym), "diagnoses": involved_diags}
            )

    if top_alts:
        alt_names = [name for name, _ in top_alts]
        alt_text = ", ".join(alt_names)
        why_line = (
            f" The AI considered {alt_text} as alternatives because they share some of the "
            f"same symptoms, but favoured {ai_diag} as more of its key features were present."
        )
    else:
        why_line = f" The AI selected {ai_diag} based on the overall symptom pattern."

    age_line = ""
    if age_band_value in {"child", "young"} and ai_diag in {
        "Appendicitis",
        "Migraine",
        "Asthma",
        "Anxiety / Panic Attack",
        "Otitis Media",
    }:
        age_line = " The patient's younger age also fits this diagnosis."
    elif age_band_value in {"adult", "older"} and ai_diag in {
        "Pneumonia",
        "Hypertension",
        "Diabetes",
        "COVID-19",
    }:
        age_line = " The patient's age group increases the baseline risk for this condition."

    temp_line = ""
    if isinstance(temperature, (int, float)) and temperature >= 38.0:
        temp_line = (
            " The presence of fever increases the probability of infectious diagnoses "
            "such as influenza, pneumonia, gastroenteritis, UTI and sepsis."
        )

    explanation_text = (
        "This educational model compares the symptoms you entered with typical patterns "
        "for several common diagnoses. It increases the probability of a diagnosis when "
        "more of its key symptoms are present and adjusts the scores for age and fever."
        + why_line
        + age_line
        + temp_line
    )

    key_features: List[Dict[str, Any]] = []

    if age_band_value != "unknown":
        key_features.append({"name": f"Age band: {age_band_value.title()}", "importance": 0.12})
    if isinstance(temperature, (int, float)):
        key_features.append({"name": f"Temperature: {temperature}°C", "importance": 0.12})

    for idx, sym in enumerate(matched_for_ai[:3]):
        key_features.append(
            {"name": label_symptom(sym), "importance": max(0.10 - idx * 0.02, 0.06)}
        )

    learning_points = [
        "Compare your diagnosis with the AI suggestion and review which symptoms support each one.",
        "Notice how adding or removing key symptoms changes the probability of each diagnosis.",
        "Some symptoms (such as fever or cough) are shared across many conditions; others are more specific.",
        "In real clinical practice, you would combine this with examination findings and investigations.",
    ]

    return {
        "explanation_text": explanation_text,
        "about": about_text,
        "key_symptoms_present": matched_labels,
        "key_features": key_features,
        "most_influential_factors": [
            {"feature": f["name"], "importance": f["importance"]} for f in key_features
        ],
        "learning_points": learning_points,
        "common_symptoms": common_symptoms,
        "alternative_diagnoses": [
            {"diagnosis": name, "probability": round(p * 100, 1)} for name, p in top_alts
        ],
    }


# -------------------------------------------------------------------
# API routes
# -------------------------------------------------------------------


def validate_case(data):
    if not isinstance(data, dict):
        raise ValueError("Case must be an object")
    age, temp = data.get("age"), data.get("temperature")
    if isinstance(age, bool) or not isinstance(age, int) or not 0 <= age <= 120:
        raise ValueError("Synthetic age must be an integer from 0 to 120")
    if isinstance(temp, bool) or not isinstance(temp, (int, float)) or not math.isfinite(temp) or not 30 <= temp <= 45:
        raise ValueError("Synthetic temperature must be 30–45")
    symptoms = data.get("symptoms")
    if not isinstance(symptoms, (dict, list)):
        raise ValueError("Symptoms must be a list or object")
    if not _normalise_symptoms(symptoms):
        raise ValueError("Select at least one fictional symptom to compare labels")
    return data

@training_bp.post("/predict")
@jwt_required()
def predict():
    data = request.get_json() or {}
    try:
        ai = mock_ai_predict(validate_case(data))
    except ValueError as exc:
        return jsonify(error=str(exc)), 400
    return jsonify({"success": True, "ai": ai})


@training_bp.post("/attempt")
@jwt_required()
def save_attempt():
    data = request.get_json() or {}
    user = resolve_current_user()
    if user is None:
        return jsonify(error="Invalid account"), 401
    diagnosis = data.get("student_diagnosis")
    if diagnosis not in DIAGNOSES:
        return jsonify(error="Select a supported educational label"), 400
    try:
        confidence = float(data.get("student_confidence"))
    except (TypeError, ValueError):
        return jsonify(error="Confidence must be numeric"), 400
    if not math.isfinite(confidence) or not 0 <= confidence <= 100:
        return jsonify(error="Confidence must be between 0 and 100"), 400
    case_input = data.get("case_input")
    if not isinstance(case_input, dict):
        return jsonify(error="case_input is required"), 400
    try:
        ai = mock_ai_predict(validate_case(case_input))
    except ValueError as exc:
        return jsonify(error=str(exc)), 400
    # Agreement with the heuristic, not clinical ground truth. Never trust client scores.
    attempt = TrainingAttempt(user_id=user.id, student_diagnosis=diagnosis,
        student_confidence=confidence, ai_diagnosis=ai["diagnosis"],
        ai_confidence=ai["confidence"], correct=diagnosis == ai["diagnosis"])
    db.session.add(attempt)
    db.session.commit()
    return jsonify(success=True, agreement=attempt.correct)


# ✅ NEW: Record a formal diagnosis (so Overview + Risk Stratification work)
@training_bp.post("/record-diagnosis")
@jwt_required()
def record_diagnosis():
    """
    Create a Diagnosis row linked to a patient (formal record).
    This is the missing bridge between Training Mode and Overview analytics.

    Expected JSON:
      {
        "patient_id": 123,
        "diagnosis_label": "Pneumonia",
        "also_update_patient_history": true   # optional (default true)
      }
    """
    data = request.get_json() or {}

    # Validate patient_id
    patient_id_raw = data.get("patient_id")
    try:
        patient_id = int(patient_id_raw)
    except (TypeError, ValueError):
        return jsonify({"success": False, "message": "patient_id must be an integer"}), 400

    diagnosis_label = (data.get("diagnosis_label") or "").strip()
    if not diagnosis_label:
        return jsonify({"success": False, "message": "diagnosis_label is required"}), 400

    patient = Patient.query.get(patient_id)
    if not patient:
        return jsonify({"success": False, "message": f"Patient {patient_id} not found"}), 404

    user = resolve_current_user()
    user_id = user.id if user is not None else None

    # Create Diagnosis (this is what /analytics/overview-v2 counts)
    diag = Diagnosis(
        patient_id=patient.id,
        diagnosis_label=diagnosis_label,
        created_by_id=user_id,   # your model allows NULL
    )
    db.session.add(diag)

    # Keep map + patient history consistent (optional)
    also_update = data.get("also_update_patient_history", True)
    if bool(also_update):
        _append_past_diagnosis(patient, diagnosis_label)

    db.session.commit()

    return jsonify({
        "success": True,
        "diagnosis": {
            "id": diag.id,
            "patient_id": diag.patient_id,
            "diagnosis_label": diag.diagnosis_label,
            "created_by_id": getattr(diag, "created_by_id", None),
        },
    })


@training_bp.get("/stats")
@jwt_required()
def stats():
    """
    Training stats.

    Behaviour:
    - If a STUDENT is logged in  -> show ONLY that student's attempts.
    - If a SUPERVISOR or no user -> show GLOBAL stats for all attempts.
    """
    user = resolve_current_user()
    role = user.role if user is not None else None

    q_all = TrainingAttempt.query

    if user is not None and role == "student":
        q = q_all.filter_by(user_id=user.id)
    else:
        q = q_all

    total = q.count()
    correct = q.filter_by(correct=True).count()
    incorrect = max(total - correct, 0)
    accuracy = round((correct / total * 100), 2) if total > 0 else 0.0

    avg_conf_query = db.session.query(func.avg(TrainingAttempt.student_confidence))
    if user is not None and role == "student":
        avg_conf_query = avg_conf_query.filter(TrainingAttempt.user_id == user.id)
    avg_conf = (avg_conf_query.scalar() or 0.0)
    avg_conf = round(float(avg_conf), 1)

    dist_query = db.session.query(
        TrainingAttempt.student_diagnosis,
        func.count(TrainingAttempt.id),
    )
    if user is not None and role == "student":
        dist_query = dist_query.filter(TrainingAttempt.user_id == user.id)

    dist_rows = dist_query.group_by(TrainingAttempt.student_diagnosis).all()

    # ✅ NEW: diagnosis_distribution (dict) for Analytics page
    diagnosis_distribution = {
        (diag or "Unknown"): int(count)
        for diag, count in dist_rows
    }

    # ✅ Keep old format too (list), in case other pages use it
    diagnosis_frequency = [
        {"diagnosis": (diag or "Unknown"), "count": int(count)}
        for diag, count in dist_rows
    ]

    last_attempt = q.order_by(TrainingAttempt.timestamp.desc()).first()
    last_attempt_at = (
        last_attempt.timestamp.isoformat()
        if last_attempt and getattr(last_attempt, "timestamp", None)
        else None
    )

    return jsonify(
        {
            "success": True,
            "total_attempts": total,
            "correct_attempts": correct,
            "incorrect_attempts": incorrect,
            "accuracy": accuracy,
            "avg_confidence": avg_conf,

            # ✅ analytics expected
            "diagnosis_distribution": diagnosis_distribution,

            # ✅ backward compatible
            "diagnosis_frequency": diagnosis_frequency,

            "last_attempt_at": last_attempt_at,
        }
    )


@training_bp.get("/student-performance")
@jwt_required()
def student_performance():
    """
    Aggregated view of how users are doing in Training Mode.
    Intended for supervisor use.
    """
    current_user = resolve_current_user()
    if not current_user or current_user.role not in {"supervisor", "admin"}:
        return jsonify({"message": "Only supervisors can view student performance."}), 403

    query = (
        db.session.query(
            User.email.label("email"),
            func.count(TrainingAttempt.id).label("attempts"),
            func.sum(
                case(
                    (TrainingAttempt.correct == True, 1),
                    else_=0,
                )
            ).label("correct"),
            func.avg(TrainingAttempt.student_confidence).label("avg_confidence"),
            func.sum(
                case(
                    (TrainingAttempt.correct == False, 1),
                    else_=0,
                )
            ).label("red_flags"),
        )
        .join(TrainingAttempt, TrainingAttempt.user_id == User.id)
        .filter(User.role == "student")
        .group_by(User.email)
        .order_by(func.lower(User.email))
    )

    results = query.all()
    students: List[Dict[str, Any]] = []

    for row in results:
        attempts = int(row.attempts or 0)
        correct = int(row.correct or 0)
        avg_conf = float(row.avg_confidence or 0.0)
        red_flags = int(row.red_flags or 0)

        accuracy = round((correct / attempts * 100.0), 1) if attempts > 0 else 0.0
        avg_conf_rounded = round(avg_conf, 1)

        students.append(
            {
                "email": row.email,
                "attempts": attempts,
                "correct": correct,
                "accuracy": accuracy,
                "avg_confidence": avg_conf_rounded,
                "red_flags": red_flags,
            }
        )

    return jsonify({"students": students}), 200
