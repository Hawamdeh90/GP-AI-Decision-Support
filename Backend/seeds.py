"""Generate local demonstration accounts and fictional cases; never import archived data."""
import os
import secrets
from datetime import datetime, timedelta
from extensions import db
from models.user import User
from models.patient import Patient
from models.diagnosis import Diagnosis
from models.training_attempt import TrainingAttempt

def seed_demo():
    credentials = os.getenv("DEMO_PASSWORD") or secrets.token_urlsafe(18)
    created=[]
    for role, email in [("admin","admin@example.test"),("supervisor","supervisor@example.test"),("gp","gp@example.test"),("student","student@example.test"),("student","student2@example.test")]:
        if not User.query.filter_by(email=email).first():
            user=User(email=email,role=role)
            user.set_password(credentials)
            db.session.add(user); created.append(email)
    db.session.commit()
    if created:
        print("Local demo accounts created:", ", ".join(created))
        print("Local demo password (save privately):", credentials)
    if not Patient.query.first():
        labels = ["Influenza","Common Cold","UTI","Asthma","Migraine","Bronchitis"]
        for i in range(12):
            label=labels[i%len(labels)]
            date=datetime.now()-timedelta(days=i*2)
            patient=Patient(first_name="Synthetic",last_name=f"Case {i+1:02}",age=24+i*4,
                sex=["Male","Female","Other"][i%3],postcode=["CF10","CF11","CF24","CF5"][i%4],
                notes="Fictional educational record. Not a real person.",past_diagnoses_json=label,created_at=date)
            db.session.add(patient);db.session.flush()
            db.session.add(Diagnosis(patient_id=patient.id,diagnosis_label=label,created_at=date))
        db.session.commit()
    # Keep initial learning history empty; displayed metrics come from actual local attempts.
