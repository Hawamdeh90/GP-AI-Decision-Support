"""Reproducible *synthetic* holdout evaluation, not a clinical benchmark.

The generator deliberately uses the same teaching templates as the heuristic;
scores therefore measure agreement with this artificial data-generating process.
No original patient/training records are used.
"""
import json, random
from pathlib import Path
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, precision_recall_fscore_support
from sklearn.model_selection import train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from routes.training import DIAGNOSES, SYMPTOM_LABELS, mock_ai_predict

SEED=42
FEATURES=sorted(set(SYMPTOM_LABELS)-{"diarrhoea"})
def build_cases():
    rng=random.Random(SEED)
    cases=[]
    for label,profile in DIAGNOSES.items():
        primary=set(profile.get("primary", []))
        secondary=set(profile.get("secondary", []))
        for _ in range(50):
            symptoms=[s for s in FEATURES if rng.random() < (0.82 if s in primary else 0.42 if s in secondary else 0.08)]
            age=rng.randint(18,80)
            if profile.get("age_risk")=="young": age=rng.randint(3,30)
            if profile.get("age_risk")=="older": age=rng.randint(48,90)
            temp=round(rng.uniform(37.8,39.4) if "fever" in symptoms else rng.uniform(36.2,37.5),1)
            cases.append((label,{"age":age,"sex":rng.choice(["M","F"]),"temperature":temp,"symptoms":symptoms}))
    return cases
def encode(case):
    return [case["age"],case["temperature"],int(case["sex"]=="F")]+[int(s in case["symptoms"]) for s in FEATURES]
def evaluate():
    cases=build_cases()
    train,test=train_test_split(cases,test_size=.2,stratify=[x[0] for x in cases],random_state=SEED)
    y=[r[0] for r in test]
    predictions={"rule_based":[mock_ai_predict(r[1])["diagnosis"] for r in test]}
    for name,est in [("ml_logreg",make_pipeline(StandardScaler(),LogisticRegression(max_iter=1000,random_state=SEED))),
                     ("ml_rf",RandomForestClassifier(n_estimators=100,random_state=SEED,n_jobs=1))]:
        est.fit([encode(r[1]) for r in train],[r[0] for r in train])
        predictions[name]=list(est.predict([encode(r[1]) for r in test]))
    overall=[]
    for model,pred in predictions.items():
        p,r,f,_=precision_recall_fscore_support(y,pred,average="macro",zero_division=0)
        overall.append({"model_id":model,"accuracy":float(accuracy_score(y,pred)),"precision":float(p),"recall":float(r),"f1":float(f)})
    per=[]
    for label in sorted(DIAGNOSES):
        subset=[i for i,x in enumerate(y) if x==label]
        per.append({"diagnosis":label,"support":len(subset),"metrics":[{"model_id":name,"accuracy":sum(pred[i]==label for i in subset)/len(subset)} for name,pred in predictions.items()]})
    return {"success":True,"seed":SEED,"train_size":len(train),"test_size":len(test),"data_origin":"synthetic teaching templates (shared with heuristic; not independent clinical evidence)","overall":overall,"per_diagnosis":per}
if __name__=="__main__":
    out=Path(__file__).parent/"data"/"synthetic_evaluation.json"
    out.parent.mkdir(exist_ok=True)
    out.write_text(json.dumps(evaluate(),indent=2)+"\n")
    print(out.name, "written")
