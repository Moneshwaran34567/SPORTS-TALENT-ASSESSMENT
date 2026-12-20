"""Printable report data for one assessment, including how each score was calculated."""
from datetime import datetime, timezone
from flask import Blueprint, jsonify
from flask_jwt_extended import jwt_required
from routes.assessment import owned_assessment
from services import scoring

bp = Blueprint("reports", __name__, url_prefix="/api")


@bp.get("/reports/<int:assessment_id>")
@jwt_required()
def report(assessment_id):
    a, err = owned_assessment(assessment_id)
    if err:
        return err
    d, r = a.to_dict(), a.result
    target = scoring.target_reps(a.exercise_type, a.duration)
    return jsonify({
        "athlete": a.user.to_dict(), "assessment": d,
        "category": scoring.category(r.final_score), "target_reps": target,
        "formula": "Test score = 0.40 x Repetition + 0.30 x Form + 0.30 x Consistency",
        "breakdown": [
            {"component": "Repetition score", "weight": 0.4, "value": r.repetition_score,
             "how": f"Valid reps divided by the target of {target} for {a.duration}s, capped at 100."},
            {"component": "Form score", "weight": 0.3, "value": r.form_score,
             "how": "60% share of attempts that were complete, plus 40% depth quality of valid reps."},
            {"component": "Consistency score", "weight": 0.3, "value": r.consistency_score,
             "how": "100 minus penalties for variation in rep depth and rep time. Needs 3+ valid reps."},
        ],
        "limitations": [
            "Scores are an illustrative application assessment, not a medical or clinical measurement.",
            "Camera angle, lighting, clothing and body position can affect pose detection accuracy.",
            "One assessment cannot decide athletic talent; it is a starting point for a conversation with a coach.",
        ],
        "generated_at": datetime.now(timezone.utc).isoformat(),
    })
