"""Profile, dashboard, recommendations and a small admin overview."""
from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required
from database import db
from models import Assessment, AssessmentResult, User, iso
from routes.helpers import clean_profile, current_user, error
from routes.leaderboard import athlete_table
from services import recommendations

bp = Blueprint("athlete", __name__, url_prefix="/api")


def user_assessments(user_id):
    return (Assessment.query.filter_by(user_id=user_id, status="completed")
            .order_by(Assessment.assessment_date.asc()).all())


def profile_payload(user):
    rows = user_assessments(user.id)
    scores = [a.result.final_score for a in rows if a.result]
    return {"user": user.to_dict(), "assessment_count": len(rows), "best_score": max(scores) if scores else None,
            "recent": [a.to_dict() for a in rows[-3:][::-1]],
            "achievements": [x.to_dict() for x in user.achievements]}


@bp.get("/profile")
@jwt_required()
def get_profile():
    return jsonify(profile_payload(current_user()))


@bp.put("/profile")
@jwt_required()
def update_profile():
    user = current_user()
    if not user.profile:
        return error("Only athletes have a profile.", 400)
    clean, errors = clean_profile(request.get_json(silent=True) or {}, require_all=False)
    if errors:
        return error("Please fix the highlighted fields.", 422, fields=errors)
    if "name" in clean:
        user.name = clean["name"]
    for f in ("age", "college", "district"):
        if f in clean:
            setattr(user.profile, f, clean[f])
    db.session.commit()
    return jsonify(profile_payload(user))


@bp.get("/dashboard")
@jwt_required()
def dashboard():
    user = current_user()
    rows = user_assessments(user.id)
    dicts = [a.to_dict() for a in rows]
    scores = [d["result"]["final_score"] for d in dicts if d["result"]]
    rank = next((e["rank"] for e in athlete_table() if e["user_id"] == user.id), None)
    return jsonify({
        "totals": {"assessments": len(rows), "latest_score": scores[-1] if scores else None,
                   "best_score": max(scores) if scores else None,
                   "total_valid_reps": sum(d["result"]["valid_reps"] for d in dicts if d["result"])},
        "history": dicts, "recent": dicts[-5:][::-1],
        "recommendations": recommendations.generate(user.id), "leaderboard_rank": rank,
        "analysis": recommendations.analyze_fitness(user.id),
        "sport_preference": user.sport_preference.to_dict() if user.sport_preference else None,
    })


@bp.get("/recommendations")
@jwt_required()
def get_recommendations():
    return jsonify(recommendations.generate(current_user().id))


@bp.get("/admin/overview")
@jwt_required()
def admin_overview():
    if current_user().role != "admin":
        return error("Administrator access required.", 403)
    athletes = User.query.filter_by(role="athlete").order_by(User.created_at.desc()).all()
    recent = (db.session.query(Assessment, User).join(User, User.id == Assessment.user_id)
              .order_by(Assessment.assessment_date.desc()).limit(25).all())
    return jsonify({
        "athlete_count": len(athletes), "assessment_count": Assessment.query.count(),
        "athletes": [u.to_dict() for u in athletes],
        "recent_assessments": [{**a.to_dict(), "athlete": u.name} for a, u in recent],
    })
