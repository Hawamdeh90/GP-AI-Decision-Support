# backend/routes/map.py
from flask import Blueprint, jsonify
from extensions import db
from models.patient import Patient

map_bp = Blueprint("map", __name__, url_prefix="/map")

# ----------------------------------------------------------------------
# Simple postcode centroids (used by map aggregation)
# ----------------------------------------------------------------------
POSTCODE_CENTROIDS = {
    "CF10": {"lat": 51.4780, "lng": -3.1760},
    "CF11": {"lat": 51.4730, "lng": -3.2000},
    "CF24": {"lat": 51.4890, "lng": -3.1660},
    "CF5":  {"lat": 51.4810, "lng": -3.2480},
}

def postcode_prefix(pc: str) -> str | None:
    """
    Extract CF-style postcode prefix, e.g. 'CF11 6DT' -> 'CF11'
    If not CF style, fall back to the first token.
    """
    if not pc:
        return None
    pc = pc.strip().upper()
    token = pc.split()[0]
    if len(token) >= 4 and token.startswith("CF") and token[2].isdigit():
        return token[:4]
    return token

# Support:
#   GET /map
#   GET /map/
#   GET /map/cases
#   GET /map/data
@map_bp.get("")
@map_bp.get("/")
@map_bp.get("/cases")
@map_bp.get("/data")
def get_cases():
    """
    Build map cases from Patient.past_diagnoses_json (comma-separated).
    This matches your Patients page 'Past diagnoses' feature and keeps map
    independent from Training Mode attempts.
    """
    patients = Patient.query.all()

    # key: (diagnosis, prefix, lat, lng)
    counts = {}

    for p in patients:
        prefix = postcode_prefix(p.postcode or "")
        if not prefix:
            continue

        centroid = POSTCODE_CENTROIDS.get(prefix)
        if not centroid:
            continue

        raw = (p.past_diagnoses_json or "").strip()
        if not raw:
            continue

        diagnoses = [d.strip() for d in raw.split(",") if d.strip()]
        for diag in diagnoses:
            key = (diag, prefix, centroid["lat"], centroid["lng"])
            counts[key] = counts.get(key, 0) + 1

    cases = []
    for (diag, prefix, lat, lng), count in sorted(counts.items(), key=lambda x: x[0][0].lower()):
        cases.append(
            {
                "diagnosis": diag,
                "postcode": prefix,   # show only area (privacy-friendly)
                "lat": float(lat),
                "lng": float(lng),
                "count": int(count),
            }
        )

    return jsonify({"success": True, "cases": cases})
