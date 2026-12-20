"""
Leaderboards built from saved results only.
Ranking rule: an athlete's score is their BEST final score (optionally for one exercise). Ties share a rank.
Colleges and districts are ranked by the AVERAGE of their athletes' best scores. One row per athlete.
"""
from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required
from sqlalchemy import func
from database import db
from models import Assessment, AssessmentResult, AthleteProfile, User

bp = Blueprint("leaderboard", __name__, url_prefix="/api")
RULE = ("Athlete score = best final score. Ties share a rank. Colleges and districts are ranked by the average "
        "of their athletes' best scores.")


def assign_ranks(rows, key):
    prev, rank = None, 0
    for i, row in enumerate(rows, start=1):
        if row[key] != prev:
            rank, prev = i, row[key]
        row["rank"] = rank
    return rows


def athlete_table(exercise=None, college=None, district=None):
    q = (db.session.query(User, AthleteProfile, AssessmentResult)
         .join(AthleteProfile, AthleteProfile.user_id == User.id)
         .join(Assessment, Assessment.user_id == User.id)
         .join(AssessmentResult, AssessmentResult.assessment_id == Assessment.id)
         .filter(User.role == "athlete", Assessment.status == "completed"))
    if exercise:
        q = q.filter(Assessment.exercise_type == exercise)
    if college:
        q = q.filter(func.lower(AthleteProfile.college) == college.strip().lower())
    if district:
        q = q.filter(func.lower(AthleteProfile.district) == district.strip().lower())
    agg = {}
    for u, p, r in q:
        e = agg.setdefault(u.id, {"user_id": u.id, "name": u.name, "college": p.college, "district": p.district,
                                  "best_score": 0.0, "assessments": 0})
        e["best_score"] = max(e["best_score"], r.final_score)
        e["assessments"] += 1
    rows = sorted(agg.values(), key=lambda e: (-e["best_score"], -e["assessments"], e["name"].lower()))
    return assign_ranks(rows, "best_score")


def group_table(field, district=None):
    groups = {}
    for e in athlete_table(district=district):
        g = groups.setdefault(e[field].strip().lower(), {field: e[field], "athletes": 0, "total": 0.0, "top_score": 0.0})
        g["athletes"] += 1
        g["total"] += e["best_score"]
        g["top_score"] = max(g["top_score"], e["best_score"])
    rows = []
    for g in groups.values():
        g["average_best"] = round(g.pop("total") / g["athletes"], 1)
        rows.append(g)
    rows.sort(key=lambda g: (-g["average_best"], -g["athletes"], g[field].lower()))
    return assign_ranks(rows, "average_best")


def filter_options():
    colleges, districts = {}, {}
    for c, d in db.session.query(AthleteProfile.college, AthleteProfile.district).all():
        colleges.setdefault(c.strip().lower(), c)
        districts.setdefault(d.strip().lower(), d)
    return {"colleges": sorted(colleges.values(), key=str.lower), "districts": sorted(districts.values(), key=str.lower)}


@bp.get("/leaderboard")
@jwt_required()
def overall():
    a = request.args
    entries = athlete_table(a.get("exercise") or None, a.get("college") or None, a.get("district") or None)
    return jsonify({"rule": RULE, "filters": filter_options(), "entries": entries})


@bp.get("/leaderboard/college")
@jwt_required()
def by_college():
    return jsonify({"rule": RULE, "entries": group_table("college", request.args.get("district") or None)})


@bp.get("/leaderboard/district")
@jwt_required()
def by_district():
    return jsonify({"rule": RULE, "entries": group_table("district")})
