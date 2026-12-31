from extensions import db
from models.patient import Patient
from utils.validators import validate_patient_payload

class PatientError(Exception):
    def __init__(self, message: str, status_code: int = 400):
        self.message = message
        self.status_code = status_code
        super().__init__(message)

def list_patients():
    return Patient.query.order_by(Patient.created_at.desc()).all()

def get_patient(patient_id: int):
    return Patient.query.get(patient_id)

def create_patient(data: dict) -> Patient:
    errors = validate_patient_payload(data)
    if errors:
        raise PatientError("; ".join(errors), 400)
    patient = Patient(
        first_name=data.get("first_name").strip(),
        last_name=data.get("last_name").strip(),
        age=int(data["age"]) if data.get("age") not in (None, "") else None,
        sex=data.get("sex"),
        postcode=(data.get("postcode") or "").strip(),
        notes=data.get("notes"),
    )
    db.session.add(patient)
    db.session.commit()
    return patient

def update_patient(patient_id: int, data: dict) -> Patient:
    patient = Patient.query.get(patient_id)
    if not patient:
        raise PatientError("Patient not found.", 404)
    errors = validate_patient_payload(data)
    if errors:
        raise PatientError("; ".join(errors), 400)
    patient.first_name = data.get("first_name").strip()
    patient.last_name = data.get("last_name").strip()
    patient.age = int(data["age"]) if data.get("age") not in (None, "") else None
    patient.sex = data.get("sex")
    patient.postcode = (data.get("postcode") or "").strip()
    patient.notes = data.get("notes")
    db.session.commit()
    return patient

def delete_patient(patient_id: int):
    patient = Patient.query.get(patient_id)
    if not patient:
        raise PatientError("Patient not found.", 404)
    db.session.delete(patient)
    db.session.commit()
