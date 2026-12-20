"""
Optional demo data:  python seed.py
Creates one admin and eight athletes whose names end in "(sample)" so nobody mistakes them for real athletes.
Sample scores are produced by the same scoring code as real assessments, from invented rep data.
"""
import random
from app import create_app
from config import Config
from database import db
from models import Assessment, AssessmentResult, AthleteProfile, User
from services import achievements, scoring

SAMPLES = [("Priya", "PSG College of Technology", "Coimbatore"), ("Arun", "PSG College of Technology", "Coimbatore"),
           ("Meena", "Government Arts College", "Salem"), ("Karthik", "Government Arts College", "Salem"),
           ("Divya", "Anna University Regional Campus", "Tirunelveli"), ("Vijay", "Anna University Regional Campus", "Tirunelveli"),
           ("Lakshmi", "Loyola College", "Chennai"), ("Suresh", "Loyola College", "Chennai")]


def main():
    app = create_app()
    rnd = random.Random(7)
    with app.app_context():
        if not User.query.filter_by(email=Config.ADMIN_EMAIL).first():
            admin = User(name="Administrator", email=Config.ADMIN_EMAIL, role="admin")
            admin.set_password(Config.ADMIN_PASSWORD)
            db.session.add(admin)
        for i, (first, college, district) in enumerate(SAMPLES):
            email = f"{first.lower()}@sample.sportiq.demo"
            if User.query.filter_by(email=email).first():
                continue
            u = User(name=f"{first} (sample)", email=email, role="athlete")
            u.set_password("Demo@1234")
            u.profile = AthleteProfile(age=rnd.randint(18, 23), college=college, district=district)
            db.session.add(u)
            db.session.flush()
            for ex in ("squat", "situp"):
                if ex == "situp" and i % 3 == 2:
                    continue
                for _ in range(rnd.randint(1, 3)):
                    n = rnd.randint(8, 18)
                    depths = [rnd.gauss(82 if ex == "squat" else 66, 5) for _ in range(n)]
                    times = [rnd.gauss(3.0, 0.5) for _ in range(n)]
                    invalid = rnd.randint(0, 4)
                    s = scoring.evaluate(ex, 60, n, invalid, depths, times)
                    a = Assessment(user_id=u.id, exercise_type=ex, duration=60)
                    a.result = AssessmentResult(total_attempts=n + invalid, valid_reps=n, invalid_reps=invalid,
                                                repetition_score=s["repetition_score"], form_score=s["form_score"],
                                                consistency_score=s["consistency_score"], final_score=s["final_score"])
                    db.session.add(a)
                    db.session.flush()
                    achievements.award(u, a.result)
        db.session.commit()
        print(f"Seeded. Admin: {Config.ADMIN_EMAIL} / {Config.ADMIN_PASSWORD}  |  sample athletes: <name>@sample.sportiq.demo / Demo@1234")


if __name__ == "__main__":
    main()
