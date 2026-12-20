"""Save and read assessments. Scores are always recalculated on the server."""
from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required
from database import db
from models import Assessment, AssessmentResult
from routes.helpers import current_user, error
from services import achievements, recommendations, scoring

bp = Blueprint("assessment", __name__, url_prefix="/api")


@bp.get("/assessments/recommended")
@jwt_required()
def recommended_assessments():
    """Return only the assessments assigned to the user's selected sport."""
    user = current_user()
    pref = user.sport_preference
    if not pref or pref.selected_sport not in recommendations.SPORTS:
        return jsonify({"selected_sport": None, "assessments": []})
    sport_info = recommendations.SPORTS[pref.selected_sport]
    return jsonify({
        "selected_sport": sport_info,
        "assessments": sport_info["assessments"],
    })


@bp.post("/assessments")
@jwt_required()
def create_assessment():
    user = current_user()
    if user.role != "athlete":
        return error("Only athlete accounts can submit assessments.", 403)
    try:
        p = scoring.validate_submission(request.get_json(silent=True) or {})
    except ValueError as exc:
        return error(str(exc), 422)

    pref = user.sport_preference
    if pref and pref.selected_sport in recommendations.SPORTS:
        allowed = recommendations.SPORTS[pref.selected_sport]["assessments"]
        if p["exercise"] not in allowed:
            return error(
                f"'{p['exercise']}' is not assigned to your selected sport ({recommendations.SPORTS[pref.selected_sport]['name']}).",
                403,
            )
    s = scoring.evaluate(
        p["exercise"], p["duration"], p["valid"], p["invalid"],
        p["depths"], p["durations"], p["measurement"], p["stability"],
    )
    a = Assessment(user_id=user.id, exercise_type=p["exercise"], duration=p["duration"], status="completed")
    a.result = AssessmentResult(total_attempts=p["total"], valid_reps=p["valid"], invalid_reps=p["invalid"],
                                repetition_score=s["repetition_score"], form_score=s["form_score"],
                                consistency_score=s["consistency_score"], final_score=s["final_score"])
    db.session.add(a)
    db.session.flush()
    new_badges = achievements.award(user, a.result)
    recs = recommendations.refresh(user)
    db.session.commit()
    return jsonify({"assessment": a.to_dict(), "scoring": s, "new_badges": new_badges, "recommendations": recs}), 201


@bp.get("/assessments")
@jwt_required()
def list_assessments():
    q = Assessment.query.filter_by(user_id=current_user().id)
    if request.args.get("exercise"):
        q = q.filter_by(exercise_type=request.args["exercise"])
    return jsonify({"assessments": [a.to_dict() for a in q.order_by(Assessment.assessment_date.desc()).all()]})


def owned_assessment(assessment_id):
    """Return (assessment, None) or (None, error_response). Athletes see only their own records."""
    a = db.session.get(Assessment, assessment_id)
    if not a:
        return None, error("Assessment not found.", 404)
    user = current_user()
    if a.user_id != user.id and user.role != "admin":
        return None, error("You can only view your own assessments.", 403)
    return a, None


@bp.get("/assessments/<int:assessment_id>")
@jwt_required()
def get_assessment(assessment_id):
    a, err = owned_assessment(assessment_id)
    if err:
        return err
    return jsonify({"assessment": a.to_dict(), "athlete": a.user.to_dict()})
