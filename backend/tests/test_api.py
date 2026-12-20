"""Run from backend/:  python -m unittest discover -s tests -v"""
import os, sys, tempfile, unittest
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from app import create_app
from database import db

REG = {"name": "Test Athlete", "email": "t@example.com", "password": "Passw0rd1", "college": "PSG Tech", "district": "Coimbatore", "age": 20}
GOOD = {"exercise_type": "squat", "duration": 60, "total_attempts": 12, "valid_reps": 10, "invalid_reps": 2,
        "rep_depths": [80, 82, 81, 79, 83, 80, 82, 81, 80, 79], "rep_durations": [3.0, 3.1, 2.9, 3.0, 3.2, 3.0, 2.9, 3.1, 3.0, 3.0]}


class ApiTests(unittest.TestCase):
    def setUp(self):
        fd, self.path = tempfile.mkstemp(suffix=".db"); os.close(fd)
        self.app = create_app({"SQLALCHEMY_DATABASE_URI": f"sqlite:///{self.path}", "TESTING": True})
        self.c = self.app.test_client()

    def tearDown(self):
        with self.app.app_context():
            db.session.remove(); db.engine.dispose()
        os.remove(self.path)

    def register(self, **over):
        r = self.c.post("/api/register", json={**REG, **over})
        return r, {"Authorization": f"Bearer {r.json['token']}"} if r.status_code == 201 else {}

    def test_register_and_no_password_leak(self):
        r, _ = self.register()
        self.assertEqual(r.status_code, 201)
        self.assertNotIn("password", str(r.json).lower())

    def test_duplicate_email_and_weak_password(self):
        self.register()
        self.assertEqual(self.register()[0].status_code, 409)
        self.assertEqual(self.register(email="b@example.com", password="short")[0].status_code, 422)

    def test_invalid_login(self):
        self.register()
        self.assertEqual(self.c.post("/api/login", json={"email": "t@example.com", "password": "wrong"}).status_code, 401)
        self.assertEqual(self.c.post("/api/login", json={"email": "t@example.com", "password": "Passw0rd1"}).status_code, 200)

    def test_protected_routes_need_token(self):
        for path in ("/api/profile", "/api/dashboard", "/api/assessments", "/api/leaderboard"):
            self.assertEqual(self.c.get(path).status_code, 401, path)

    def test_save_assessment_recalculates_scores(self):
        _, h = self.register()
        r = self.c.post("/api/assessments", json={**GOOD, "final_score": 100}, headers=h)  # forged score is ignored
        self.assertEqual(r.status_code, 201)
        self.assertLess(r.json["assessment"]["result"]["final_score"], 100)
        self.assertIn("First assessment", r.json["new_badges"])

    def test_invalid_scores_rejected(self):
        _, h = self.register()
        bad = [{**GOOD, "exercise_type": "burpee"}, {**GOOD, "valid_reps": 99}, {**GOOD, "duration": 5},
               {**GOOD, "rep_depths": [250] * 10}, {**GOOD, "rep_durations": [0.1] * 10}, {**GOOD, "total_attempts": 50}]
        for payload in bad:
            self.assertEqual(self.c.post("/api/assessments", json=payload, headers=h).status_code, 422, payload)

    def test_cannot_read_other_users_assessment(self):
        _, h1 = self.register()
        aid = self.c.post("/api/assessments", json=GOOD, headers=h1).json["assessment"]["id"]
        _, h2 = self.register(email="o@example.com")
        self.assertEqual(self.c.get(f"/api/assessments/{aid}", headers=h2).status_code, 403)
        self.assertEqual(self.c.get(f"/api/reports/{aid}", headers=h2).status_code, 403)
        self.assertEqual(self.c.get(f"/api/assessments/{aid}", headers=h1).status_code, 200)

    def test_empty_dashboard_and_recommendations(self):
        _, h = self.register()
        d = self.c.get("/api/dashboard", headers=h).json
        self.assertEqual(d["totals"]["assessments"], 0)
        self.assertIsNone(d["totals"]["best_score"])
        self.assertEqual(d["recommendations"]["status"], "insufficient_data")

    def test_leaderboard_one_row_per_athlete_and_filters(self):
        _, h = self.register()
        self.c.post("/api/assessments", json=GOOD, headers=h)
        self.c.post("/api/assessments", json=GOOD, headers=h)
        e = self.c.get("/api/leaderboard", headers=h).json["entries"]
        self.assertEqual(len(e), 1); self.assertEqual(e[0]["assessments"], 2)
        self.assertEqual(len(self.c.get("/api/leaderboard?district=Salem", headers=h).json["entries"]), 0)
        self.assertEqual(self.c.get("/api/leaderboard/college", headers=h).json["entries"][0]["athletes"], 1)

    def test_strength_recommendation_needs_both_tests(self):
        _, h = self.register()
        self.c.post("/api/assessments", json=GOOD, headers=h)
        self.assertEqual(self.c.get("/api/recommendations", headers=h).json["status"], "insufficient_data")
        sit = {**GOOD, "exercise_type": "situp", "rep_depths": [66] * 10}
        self.c.post("/api/assessments", json=sit, headers=h)
        out = self.c.get("/api/recommendations", headers=h).json
        self.assertIn(out["status"], ("ok", "no_match"))

    def test_admin_overview_blocked_for_athlete(self):
        _, h = self.register()
        self.assertEqual(self.c.get("/api/admin/overview", headers=h).status_code, 403)

    def test_jump_and_run_assessments_and_recommendations(self):
        _, h = self.register()
        jump = {"exercise_type": "jump", "duration": 30, "total_attempts": 6, "valid_reps": 6, "invalid_reps": 0,
                "rep_depths": [72, 74, 73, 71, 72, 73], "rep_durations": [1.1, 1.0, 1.1, 1.0, 1.1, 1.0]}
        run = {"exercise_type": "run", "duration": 30, "total_attempts": 23, "valid_reps": 23, "invalid_reps": 0,
               "rep_depths": [95] * 23, "rep_durations": [0.45] * 23}
        self.assertEqual(self.c.post("/api/assessments", json=jump, headers=h).status_code, 201)
        r = self.c.post("/api/assessments", json=run, headers=h)
        self.assertEqual(r.status_code, 201)
        sports = [it["sport"] for it in r.json["recommendations"]["items"]]
        self.assertIn("Basketball or volleyball", sports)
        self.assertIn("Sprinting", sports)

    def test_sport_selection_all_10_tests_analysis_and_workout_plan(self):
        _, h = self.register()
        # 1. Select sport
        sp = self.c.post("/api/sports/select", json={
            "selected_sport": "football", "experience_level": "intermediate",
            "fitness_goal": "speed_agility", "training_days_per_week": 5, "limitations": "knee",
        }, headers=h)
        self.assertEqual(sp.status_code, 200)
        self.assertEqual(sp.json["preference"]["selected_sport"], "football")

        # 2. Submit Football-mapped hold & measurement assessments
        self.assertEqual(self.c.post("/api/assessments", json={
            "exercise_type": "balance", "measurement_value": 40, "stability_score": 90,
        }, headers=h).status_code, 201)
        self.assertEqual(self.c.post("/api/assessments", json={
            "exercise_type": "agility", "measurement_value": 10.5, "duration": 30,
        }, headers=h).status_code, 201)
        self.assertEqual(self.c.post("/api/assessments", json={
            "exercise_type": "jump", "duration": 30, "total_attempts": 6, "valid_reps": 6, "invalid_reps": 0,
            "rep_depths": [72, 74, 73, 71, 72, 73], "rep_durations": [1.1, 1.0, 1.1, 1.0, 1.1, 1.0],
        }, headers=h).status_code, 201)
        self.assertEqual(self.c.post("/api/assessments", json={
            "exercise_type": "cardio", "measurement_value": 2200, "duration": 720,
        }, headers=h).status_code, 201)

        # 3. Fitness analysis
        an = self.c.get("/api/analysis", headers=h)
        self.assertEqual(an.status_code, 200)
        self.assertEqual(an.json["selected_sport"]["id"], "football")
        self.assertIsNotNone(an.json["overall_score"])
        self.assertEqual(an.json["completed_tests"], 4)

        # 4. Generate 7-day personalized workout plan
        wp = self.c.post("/api/workouts/generate", headers=h)
        self.assertEqual(wp.status_code, 201)
        plan = wp.json["plan"]
        self.assertEqual(len(plan["weekly_schedule"]), 7)
        monday_ex = plan["weekly_schedule"][0]["exercises"][0]["name"]

        # 5. Reject unverified workout with 0 reps & 0 duration, then record camera-verified workout
        bad_verify = self.c.post("/api/workouts/verify", json={
            "plan_id": plan["id"], "day_name": "Monday", "exercise_name": monday_ex,
            "verification_mode": "camera_verified", "completed_sets": 1, "verified_reps": 0, "verified_duration": 0,
        }, headers=h)
        self.assertEqual(bad_verify.status_code, 422)

        comp = self.c.post("/api/workouts/verify", json={
            "plan_id": plan["id"], "day_name": "Monday", "exercise_name": monday_ex,
            "verification_mode": "camera_verified", "target_sets": 1, "completed_sets": 1,
            "target_reps": 12, "verified_reps": 12, "verified_duration": 25, "form_score": 92.5,
        }, headers=h)
        self.assertEqual(comp.status_code, 201)
        self.assertEqual(comp.json["session"]["verification_mode"], "camera_verified")
        hist = self.c.get("/api/workouts/history", headers=h).json
        self.assertEqual(len(hist["history"]), 1)
        self.assertEqual(hist["summary"]["camera_verified_count"], 1)

    def test_sport_specific_assessment_filtering_and_enforcement(self):
        _, h = self.register()
        expected = {
            "football": ["run", "agility", "cardio", "jump", "balance"],
            "basketball": ["jump", "agility", "run", "cardio"],
            "volleyball": ["jump", "pushup", "agility", "balance", "flexibility"],
            "sprinting": ["run", "jump", "squat", "agility"],
        }
        for sport_id, tests_list in expected.items():
            r = self.c.post("/api/sports/select", json={"selected_sport": sport_id}, headers=h)
            self.assertEqual(r.status_code, 200)
            rec = self.c.get("/api/assessments/recommended", headers=h)
            self.assertEqual(rec.status_code, 200)
            self.assertEqual(rec.json["assessments"], tests_list)

        # Currently sprinting: plank is NOT in sprinting assessments -> 403
        blocked = self.c.post("/api/assessments", json={
            "exercise_type": "plank", "measurement_value": 45, "stability_score": 90,
        }, headers=h)
        self.assertEqual(blocked.status_code, 403)

        # Squat IS in sprinting assessments -> 201
        allowed = self.c.post("/api/assessments", json=GOOD, headers=h)
        self.assertEqual(allowed.status_code, 201)

        # Analysis & workout plan reflect sprinting
        an = self.c.get("/api/analysis", headers=h).json
        self.assertEqual(an["allowed_assessments"], expected["sprinting"])
        self.assertEqual(an["total_tests"], 4)
        self.assertEqual(an["completed_tests"], 1)
        wp = self.c.post("/api/workouts/generate", headers=h)
        self.assertEqual(wp.status_code, 201)
        self.assertEqual(wp.json["plan"]["sport"], "sprinting")


if __name__ == "__main__":
    unittest.main()
