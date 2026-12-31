"""Model cards and measured synthetic-holdout evaluation artifact."""
import json
from pathlib import Path
from flask import Blueprint, jsonify
models_bp=Blueprint("models",__name__,url_prefix="/models")
ARTIFACT=Path(__file__).resolve().parent.parent/"data"/"synthetic_evaluation.json"

def artifact():
    return json.loads(ARTIFACT.read_text())

@models_bp.get("/summary")
def models_summary():
    data=artifact()
    models=[]
    for name,title,kind,notes,description in [
        ("rule_based","Rule-based teaching engine","rule_based","Live educational heuristic; normalised scores are not calibrated probabilities.","Rule scores, ranked labels and evidence traces"),
        ("ml_logreg","Logistic Regression","ml","Offline synthetic benchmark only. Not used by the interactive prediction endpoint.","Multiclass baseline"),
        ("ml_rf","Random Forest","ml","Offline synthetic benchmark only. Not used by the interactive prediction endpoint.","Tree-ensemble baseline")]:
        models.append({"id":name,"display_name":title,"kind":kind,"status":"educational" if name=="rule_based" else "experimental","notes":notes,"input_features":["Age","Temperature","Binary symptom flags"],"output_description":description,"training_data":{"type":"No training" if name=="rule_based" else "Generated synthetic cases","size":None if name=="rule_based" else data["train_size"],"notes":"Shared teaching templates; not clinically valid"},"limitations":["Synthetic data only","Not clinically validated","Not a medical device"],"global_importance":[]})
    return jsonify(success=True,models=models)

@models_bp.get("/metrics")
def models_metrics():
    return jsonify(artifact())
