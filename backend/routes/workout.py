"""Sport selection, AI fitness analysis, personalized workout plans, and live-verified workout sessions."""
from datetime import datetime, timezone
import json
from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required
from database import db
from models import UserSportPreference, WorkoutPlan, WorkoutSession
from routes.helpers import current_user, error
from services import recommendations, workout_generator

bp = Blueprint("workout", __name__, url_prefix="/api")

VALID_EXPERIENCE = {"beginner", "intermediate", "advanced"}
VALID_GOALS = {"general_fitness", "strength", "speed_agility", "endurance", "explosive_power"}
VALID_VERIFICATION_MODES = {"camera_verified", "manual_verified"}


@bp.get("/sports")
@jwt_required()
def list_sports():
    user = current_user()
    pref = UserSportPreference.query.filter_by(user_id=user.id).first()
    return jsonify({
        "sports": list(recommendations.SPORTS.values()),
        "preference": pref.to_dict() if pref else None,
    })


@bp.post("/sports/select")
@jwt_required()
def select_sport():
    user = current_user()
    data = request.get_json(silent=True) or {}
    sport = str(data.get("selected_sport", "")).strip().lower()
    if sport not in recommendations.SPORTS:
        return error("Please select a valid sport.", 422, fields={"selected_sport": "Unsupported sport."})

    exp = str(data.get("experience_level", "beginner")).strip().lower()
    if exp not in VALID_EXPERIENCE:
        exp = "beginner"

    goal = str(data.get("fitness_goal", "general_fitness")).strip().lower()
    if goal not in VALID_GOALS:
        goal = "general_fitness"

    try:
        days = int(data.get("training_days_per_week", 5))
    except (TypeError, ValueError):
        return error("Training days must be between 2 and 7.", 422)
    if not 2 <= days <= 7:
        return error("Training days must be between 2 and 7.", 422)

    limitations = str(data.get("limitations", "")).strip()[:250]

    pref = UserSportPreference.query.filter_by(user_id=user.id).first()
    if not pref:
        pref = UserSportPreference(user_id=user.id, selected_sport=sport)
        db.session.add(pref)
    pref.selected_sport = sport
    pref.experience_level = exp
    pref.fitness_goal = goal
    pref.training_days_per_week = days
    pref.limitations = limitations
    db.session.commit()
    return jsonify({"preference": pref.to_dict(), "sport": recommendations.SPORTS[sport]})


@bp.get("/analysis")
@jwt_required()
def get_analysis():
    return jsonify(recommendations.analyze_fitness(current_user().id))


@bp.get("/workouts/plan")
@jwt_required()
def get_workout_plan():
    user = current_user()
    plan = WorkoutPlan.query.filter_by(user_id=user.id).order_by(WorkoutPlan.created_at.desc()).first()
    if not plan:
        return jsonify({"plan": None, "sessions": []})
    sessions = WorkoutSession.query.filter_by(user_id=user.id, plan_id=plan.id).all()
    return jsonify({"plan": plan.to_dict(), "sessions": [s.to_dict() for s in sessions]})


@bp.post("/workouts/generate")
@jwt_required()
def generate_workout_plan():
    user = current_user()
    pref = UserSportPreference.query.filter_by(user_id=user.id).first()
    if not pref:
        return error("Please select your interested sport first.", 422)

    generated = workout_generator.generate_plan(user, pref)
    plan = WorkoutPlan(
        user_id=user.id,
        sport=generated["sport"],
        overall_score=generated["overall_score"],
        strengths_json=json.dumps(generated["strengths"]),
        focus_areas_json=json.dumps(generated["focus_areas"]),
        weekly_schedule_json=json.dumps(generated["weekly_schedule"]),
        recovery_notes=generated["recovery_notes"],
    )
    db.session.add(plan)
    db.session.commit()
    return jsonify({"plan": plan.to_dict(), "sessions": []}), 201


@bp.post("/workouts/verify")
@jwt_required()
def verify_workout_session():
    """Record a workout exercise as completed ONLY after live camera or guided measurement verification."""
    user = current_user()
    data = request.get_json(silent=True) or {}
    plan_id = data.get("plan_id")
    day_name = str(data.get("day_name", "")).strip()
    exercise_name = str(data.get("exercise_name", "")).strip()
    mode = str(data.get("verification_mode", "")).strip()

    if not plan_id or not day_name or not exercise_name:
        return error("plan_id, day_name, and exercise_name are required.", 422)
    if mode not in VALID_VERIFICATION_MODES:
        return error("verification_mode must be camera_verified or manual_verified.", 422)

    plan = db.session.get(WorkoutPlan, plan_id)
    if not plan or plan.user_id != user.id:
        return error("Workout plan not found.", 404)

    try:
        target_sets = int(data.get("target_sets", 1))
        completed_sets = int(data.get("completed_sets", 0))
        target_reps = int(data.get("target_reps", 0))
        verified_reps = int(data.get("verified_reps", 0))
        verified_duration = int(data.get("verified_duration", 0))
        form_score = data.get("form_score")
        form_score = float(form_score) if form_score is not None else None
    except (TypeError, ValueError):
        return error("Invalid numeric workout verification metrics.", 422)

    if completed_sets < 1 or (verified_reps <= 0 and verified_duration <= 0):
        return error("Workout cannot be recorded without verified repetitions or duration.", 422)

    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    session = WorkoutSession(
        user_id=user.id,
        plan_id=plan.id,
        day_name=day_name,
        exercise_name=exercise_name,
        verification_mode=mode,
        target_sets=target_sets,
        completed_sets=completed_sets,
        target_reps=target_reps,
        verified_reps=verified_reps,
        verified_duration=verified_duration,
        form_score=round(form_score, 1) if form_score is not None else None,
        completed_date=today,
    )
    db.session.add(session)
    db.session.commit()

    all_sessions = WorkoutSession.query.filter_by(user_id=user.id, plan_id=plan.id).all()
    return jsonify({"session": session.to_dict(), "sessions": [s.to_dict() for s in all_sessions]}), 201


@bp.get("/workouts/history")
@jwt_required()
def workout_history():
    user = current_user()
    items = (WorkoutSession.query.filter_by(user_id=user.id)
             .order_by(WorkoutSession.completed_at.desc()).limit(50).all())
    return jsonify({
        "history": [s.to_dict() for s in items],
        "summary": {
            "total_sessions": len(items),
            "camera_verified_count": sum(1 for s in items if s.verification_mode == "camera_verified"),
            "manual_verified_count": sum(1 for s in items if s.verification_mode == "manual_verified"),
            "total_verified_reps": sum(s.verified_reps for s in items),
            "total_verified_duration": sum(s.verified_duration for s in items),
        },
    })
