import unittest, math
from app import create_app
from extensions import db
from models.user import User
from models.training_attempt import TrainingAttempt
from models.patient import Patient
from routes.training import mock_ai_predict
from evaluate_models import evaluate

CASE={"age":30,"sex":"M","temperature":38.4,"symptoms":{"fever":True,"cough":True}}
class AppTests(unittest.TestCase):
    def setUp(self):
        self.app=create_app({"TESTING":True,"SQLALCHEMY_DATABASE_URI":"sqlite://","JWT_SECRET_KEY":"test-only-"+("x"*40)})
        self.ctx=self.app.app_context();self.ctx.push();db.create_all()
        for role in ("student","gp","supervisor","admin"):
            u=User(email=f"{role}@example.test",role=role);u.set_password("local-test-password");db.session.add(u)
        db.session.commit()
        self.c=self.app.test_client()
    def tearDown(self):
        db.session.remove();db.drop_all();self.ctx.pop()
    def login(self,role):
        response=self.c.post("/api/auth/login",json={"email":f"{role}@example.test","password":"local-test-password"})
        self.assertEqual(response.status_code,200)
        self.assertNotIn("access_token",response.json)
        return {"X-CSRF-TOKEN":self.c.get_cookie("csrf_access_token").value}
    def test_health_and_unknown_api(self):
        self.assertEqual(self.c.get("/health").status_code,200)
        self.assertEqual(self.c.get("/api/does-not-exist").status_code,404)
    def test_unauthed_routes(self):
        for path in ("patients","map","analytics/stats","supervisor/students/performance","admin/users","models/metrics","training/stats"):
            self.assertEqual(self.c.get("/api/"+path).status_code,401,path)
    def test_wrong_password(self):
        self.assertEqual(self.c.post("/api/auth/login",json={"email":"student@example.test","password":"no"}).status_code,401)
    def test_student_restricted(self):
        self.login("student")
        for path in ("patients","map","analytics/stats","supervisor/students/performance","admin/users","models/metrics"):
            self.assertEqual(self.c.get("/api/"+path).status_code,403,path)
        self.assertEqual(self.c.get("/api/training/stats").status_code,200)
    def test_csrf_required(self):
        self.login("gp")
        self.assertEqual(self.c.post("/api/patients",json={}).status_code,401)
    def test_origin_rejected(self):
        self.assertEqual(self.c.post("/api/auth/login",json={},headers={"Origin":"https://untrusted.invalid"}).status_code,403)
    def test_patient_create_read_delete(self):
        h=self.login("gp")
        payload={"first_name":"Synthetic","last_name":"Case","age":30,"sex":"M","postcode":"CF10","notes":"fictional"}
        response=self.c.post("/api/patients",json=payload,headers=h)
        self.assertEqual(response.status_code,201,response.json)
        id=response.json["id"]
        self.assertEqual(self.c.get(f"/api/patients/{id}").json["full_name"],"Synthetic Case")
        self.assertEqual(self.c.delete(f"/api/patients/{id}",headers=h).status_code,200)
        self.assertEqual(self.c.get(f"/api/patients/{id}").status_code,404)
    def test_model_prediction_validation(self):
        h=self.login("student")
        self.assertEqual(self.c.post("/api/training/predict",json={"age":-1},headers=h).status_code,400)
        r=self.c.post("/api/training/predict",json=CASE,headers=h)
        self.assertEqual(r.status_code,200,r.json)
        self.assertAlmostEqual(sum(r.json["ai"]["probabilities"].values()),1)
    def test_attempt_server_recompute_and_isolation(self):
        h=self.login("student")
        ai=mock_ai_predict(CASE)
        r=self.c.post("/api/training/attempt",json={"student_diagnosis":ai["diagnosis"],"student_confidence":75,"case_input":CASE,"correct":False,"ai_diagnosis":"fabricated","ai_confidence":999},headers=h)
        self.assertEqual(r.status_code,200,r.json)
        self.assertTrue(r.json["agreement"])
        row=TrainingAttempt.query.one()
        self.assertEqual(row.ai_diagnosis,ai["diagnosis"]);self.assertTrue(row.correct)
        self.assertEqual(self.c.get("/api/training/stats").json["total_attempts"],1)
        h=self.login("gp")
        self.assertEqual(self.c.post("/api/training/attempt",json={"student_diagnosis":"Influenza","student_confidence":50,"case_input":CASE},headers=h).status_code,200)
        self.login("student")
        self.assertEqual(self.c.get("/api/training/stats").json["total_attempts"],1)
    def test_invalid_attempt(self):
        h=self.login("student")
        for confidence in (-1,101,"NaN"):
            r=self.c.post("/api/training/attempt",json={"student_diagnosis":"Influenza","student_confidence":confidence,"case_input":CASE},headers=h)
            self.assertEqual(r.status_code,400)
        self.assertEqual(TrainingAttempt.query.count(),0)
    def test_admin_role_guard_and_revocation(self):
        h=self.login("supervisor")
        self.assertEqual(self.c.get("/api/admin/users").status_code,403)
        self.assertEqual(self.c.get("/api/supervisor/students/performance").status_code,200)
        self.login("admin")
        self.assertEqual(self.c.get("/api/admin/users").status_code,200)
        self.login("gp")
        u=User.query.filter_by(role="gp").one();u.is_active=False;db.session.commit()
        self.assertEqual(self.c.get("/api/patients").status_code,401)
    def test_logout(self):
        h=self.login("student")
        self.assertEqual(self.c.post("/api/auth/logout",headers=h).status_code,200)
        self.assertEqual(self.c.get("/api/auth/me").status_code,401)
    def test_model_artifact(self):
        self.login("gp")
        r=self.c.get("/api/models/metrics")
        self.assertEqual(r.status_code,200)
        self.assertEqual(r.json["train_size"],720);self.assertEqual(r.json["test_size"],180)
        self.assertEqual(len(r.json["overall"]),3)
        for model in r.json["overall"]:
            for metric in ("accuracy","precision","recall","f1"):
                self.assertTrue(0<=model[metric]<=1)

if __name__=="__main__":unittest.main()
