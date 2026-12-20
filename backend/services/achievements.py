"""Simple, transparent badge rules, evaluated after every saved assessment."""
from database import db
from models import Achievement, Assessment

RULES = [
    ("First assessment", lambda r, n: n >= 1),
    ("10 valid reps in one test", lambda r, n: r.valid_reps >= 10),
    ("Strong form (85+)", lambda r, n: r.form_score >= 85),
    ("Steady rhythm (85+)", lambda r, n: r.consistency_score >= 85),
    ("Score 70+", lambda r, n: r.final_score >= 70),
    ("Five assessments", lambda r, n: n >= 5),
]


def award(user, result):
    """Add any newly earned badges and return their names."""
    count = Assessment.query.filter_by(user_id=user.id).count()
    owned = {a.badge_name for a in user.achievements}
    new = [name for name, ok in RULES if name not in owned and ok(result, count)]
    for name in new:
        db.session.add(Achievement(user_id=user.id, badge_name=name))
    return new
