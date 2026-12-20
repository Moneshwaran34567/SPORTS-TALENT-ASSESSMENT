"""
Sport catalog, configurable sport-specific fitness weights, AI fitness analysis,
and transparent rule-based sport recommendations built ONLY from completed assessments.
"""
from database import db
from models import Assessment, AssessmentResult, Recommendation, UserSportPreference
from services import scoring

DISCLAIMER = (
    "These are preliminary, application-estimated insights based on your completed fitness assessments. "
    "They are not medically or scientifically validated clinical diagnostics."
)
MIN_SCORE = 70
LABELS = {k: v["label"] for k, v in scoring.EXERCISES.items()}

# 8 supported sports with configurable characteristic weights (sum to 1.0)
SPORTS = {
    "cricket": {
        "id": "cricket", "name": "Cricket",
        "description": "Requires explosive fielding agility, hand-eye coordination, rotational core power, and match endurance.",
        "priorities": ["Agility", "Coordination", "Endurance", "Strength"],
        "assessments": ["agility", "run", "cardio", "squat", "pushup"],
        "weights": {"agility": 0.20, "coordination": 0.20, "endurance": 0.15, "strength": 0.15, "explosive_power": 0.10, "core_stability": 0.10, "flexibility": 0.05, "speed": 0.05, "balance": 0.0},
    },
    "football": {
        "id": "football", "name": "Football",
        "description": "Demands repeated sprint speed, rapid change of direction, 90-minute aerobic endurance, and single-leg balance.",
        "priorities": ["Speed", "Agility", "Endurance", "Balance"],
        "assessments": ["run", "agility", "cardio", "jump", "balance"],
        "weights": {"speed": 0.20, "agility": 0.20, "endurance": 0.20, "balance": 0.15, "strength": 0.10, "explosive_power": 0.10, "core_stability": 0.05, "coordination": 0.0, "flexibility": 0.0},
    },
    "basketball": {
        "id": "basketball", "name": "Basketball",
        "description": "Built on vertical explosive power, lateral defensive agility, sprint speed, and court conditioning.",
        "priorities": ["Explosive power", "Agility", "Speed", "Endurance"],
        "assessments": ["jump", "agility", "run", "cardio"],
        "weights": {"explosive_power": 0.25, "agility": 0.20, "coordination": 0.15, "speed": 0.15, "endurance": 0.10, "core_stability": 0.10, "strength": 0.05, "balance": 0.0, "flexibility": 0.0},
    },
    "volleyball": {
        "id": "volleyball", "name": "Volleyball",
        "description": "Focuses on vertical jump height, landing balance, upper-body strength, agility, and shoulder mobility.",
        "priorities": ["Explosive power", "Balance", "Strength", "Agility"],
        "assessments": ["jump", "pushup", "agility", "balance", "flexibility"],
        "weights": {"explosive_power": 0.25, "balance": 0.20, "strength": 0.20, "agility": 0.15, "core_stability": 0.10, "flexibility": 0.10, "speed": 0.0, "endurance": 0.0, "coordination": 0.0},
    },
    "sprinting": {
        "id": "sprinting", "name": "Sprinting",
        "description": "Pure track acceleration, maximum sprint speed, lower-body power, and running mechanics.",
        "priorities": ["Speed", "Explosive power", "Strength", "Agility"],
        "assessments": ["run", "jump", "squat", "agility"],
        "weights": {"speed": 0.35, "explosive_power": 0.25, "strength": 0.20, "agility": 0.10, "core_stability": 0.05, "flexibility": 0.05, "endurance": 0.0, "balance": 0.0, "coordination": 0.0},
    },
    "badminton": {
        "id": "badminton", "name": "Badminton",
        "description": "High-tempo court sport requiring lightning footwork speed, lunge flexibility, balance, and stamina.",
        "priorities": ["Speed", "Agility", "Balance", "Endurance"],
        "assessments": ["run", "agility", "balance", "cardio", "flexibility"],
        "weights": {"speed": 0.20, "agility": 0.20, "balance": 0.15, "endurance": 0.15, "flexibility": 0.10, "explosive_power": 0.10, "coordination": 0.10, "strength": 0.0, "core_stability": 0.0},
    },
    "athletics": {
        "id": "athletics", "name": "Athletics",
        "description": "Track & field performance driven by sprint speed, explosive power, mobility, and aerobic capacity.",
        "priorities": ["Speed", "Explosive power", "Endurance", "Flexibility"],
        "assessments": ["run", "jump", "cardio", "squat", "flexibility"],
        "weights": {"speed": 0.25, "explosive_power": 0.20, "endurance": 0.20, "strength": 0.15, "flexibility": 0.10, "core_stability": 0.10, "agility": 0.0, "balance": 0.0, "coordination": 0.0},
    },
    "tennis": {
        "id": "tennis", "name": "Tennis",
        "description": "Combines lateral court agility, stroke core stability, sprint speed, and multi-set endurance.",
        "priorities": ["Agility", "Core stability", "Speed", "Endurance"],
        "assessments": ["agility", "run", "cardio", "plank", "flexibility"],
        "weights": {"agility": 0.20, "coordination": 0.20, "speed": 0.15, "endurance": 0.15, "core_stability": 0.15, "strength": 0.10, "flexibility": 0.05, "balance": 0.0, "explosive_power": 0.0},
    },
    "hockey": {
        "id": "hockey", "name": "Hockey",
        "description": "Fast-paced turf sport demanding sprint speed, low-stance core endurance, agility, and lower-body strength.",
        "priorities": ["Speed", "Agility", "Endurance", "Strength"],
        "assessments": ["run", "agility", "cardio", "plank", "squat"],
        "weights": {"speed": 0.20, "agility": 0.20, "endurance": 0.20, "coordination": 0.15, "core_stability": 0.15, "strength": 0.10, "balance": 0.0, "flexibility": 0.0, "explosive_power": 0.0},
    },
}

# Maps the 9 fitness characteristics to the assessments that measure them
CHARACTERISTIC_MAP = {
    "strength": {"label": "Strength", "tests": ["squat", "pushup"]},
    "speed": {"label": "Speed", "tests": ["run"]},
    "endurance": {"label": "Endurance", "tests": ["cardio", "situp"]},
    "agility": {"label": "Agility", "tests": ["agility", "run"]},
    "flexibility": {"label": "Flexibility", "tests": ["flexibility"]},
    "balance": {"label": "Balance", "tests": ["balance"]},
    "coordination": {"label": "Coordination", "tests": ["agility", "jump", "run"]},
    "explosive_power": {"label": "Explosive Power", "tests": ["jump"]},
    "core_stability": {"label": "Core Stability", "tests": ["plank", "situp"]},
}

RULES = [
    {"needs": ["squat", "situp"], "sport": "Strength-based sports (weightlifting, powerlifting, wrestling)",
     "reason": "Lower-body and core strength tests both scored well."},
    {"needs": ["jump"], "sport": "Basketball or volleyball", "reason": "Strong vertical jump suggests explosive power."},
    {"needs": ["run"], "sport": "Sprinting", "reason": "Strong short-run speed suggests sprint potential."},
]


def best_scores(user_id):
    rows = (db.session.query(Assessment.exercise_type, AssessmentResult.final_score)
            .join(AssessmentResult, AssessmentResult.assessment_id == Assessment.id)
            .filter(Assessment.user_id == user_id, Assessment.status == "completed").all())
    best = {}
    for ex, score in rows:
        best[ex] = max(best.get(ex, 0), score)
    return best


def analyze_fitness(user_id, selected_sport=None):
    """Build a complete, non-fabricated fitness profile from the user's completed assessments."""
    if not selected_sport:
        pref = UserSportPreference.query.filter_by(user_id=user_id).first()
        selected_sport = pref.selected_sport if pref else None

    best = best_scores(user_id)
    sport_info = SPORTS.get(selected_sport) if selected_sport else None
    allowed_ids = list(sport_info["assessments"]) if sport_info else list(scoring.EXERCISES.keys())

    total_tests = len(allowed_ids)
    completed_count = len([k for k in allowed_ids if k in best])
    completion_pct = round(100.0 * completed_count / total_tests, 1) if total_tests else 0.0

    characteristics = []
    char_scores = {}
    for key, meta in CHARACTERISTIC_MAP.items():
        vals = [best[t] for t in meta["tests"] if t in best]
        score = round(sum(vals) / len(vals), 1) if vals else None
        char_scores[key] = score
        characteristics.append({
            "key": key,
            "label": meta["label"],
            "score": score,
            "measured_by": [LABELS[t] for t in meta["tests"]],
            "status": "Measured" if score is not None else "Not assessed yet",
        })

    # Sport-specific weighted score using ONLY measured characteristics
    overall_score = None
    if sport_info:
        w_sum, val_sum = 0.0, 0.0
        for k, w in sport_info["weights"].items():
            if w > 0 and char_scores.get(k) is not None:
                w_sum += w
                val_sum += char_scores[k] * w
        if w_sum > 0:
            overall_score = round(val_sum / w_sum, 1)
    if overall_score is None and best:
        overall_score = round(sum(best.values()) / len(best), 1)

    measured = [c for c in characteristics if c["score"] is not None]
    strengths = sorted([c for c in measured if c["score"] >= 70], key=lambda x: -x["score"])
    improvements = sorted([c for c in measured if c["score"] < 70], key=lambda x: x["score"])

    # If user has measured areas but none < 70, pick the lowest measured area as a growth target
    if not improvements and len(measured) >= 2:
        lowest = min(measured, key=lambda x: x["score"])
        improvements = [{**lowest, "note": "Lowest relative area — good focus for marginal gains"}]

    assessment_breakdown = [
        {
            "exercise_type": k,
            "label": LABELS.get(k, k),
            "best_score": best.get(k),
            "completed": k in best,
            "category": scoring.category(best[k]) if k in best else "Pending",
        }
        for k in allowed_ids
    ]

    recs = []
    if not best:
        recs.append("Complete at least one fitness assessment to generate personalized sport-specific insights.")
    else:
        for imp in improvements[:3]:
            recs.append(f"Prioritize {imp['label']} training (current score: {imp['score']}) to raise your baseline.")
        if sport_info:
            missing = [
                CHARACTERISTIC_MAP[k]["label"]
                for k, w in sport_info["weights"].items()
                if w >= 0.15 and char_scores.get(k) is None
            ]
            if missing:
                recs.append(f"For {sport_info['name']}, complete assessments covering: {', '.join(missing)}.")
            else:
                recs.append(f"Your key {sport_info['name']} metrics are measured — follow your weekly sport-specific plan.")

    return {
        "selected_sport": sport_info,
        "allowed_assessments": allowed_ids,
        "overall_score": overall_score,
        "category": scoring.category(overall_score) if overall_score is not None else "No data",
        "completed_tests": completed_count,
        "total_tests": total_tests,
        "completion_pct": completion_pct,
        "characteristics": characteristics,
        "strengths": strengths,
        "areas_to_improve": improvements,
        "assessment_breakdown": assessment_breakdown,
        "recommendations": recs,
        "disclaimer": DISCLAIMER,
    }


def generate(user_id):
    best = best_scores(user_id)
    items = []
    for rule in RULES:
        if all(best.get(n, 0) >= MIN_SCORE for n in rule["needs"]):
            avg = sum(best[n] for n in rule["needs"]) / len(rule["needs"])
            items.append({
                "sport": rule["sport"], "reason": rule["reason"],
                "evidence": ", ".join(f"{LABELS[n]} best {best[n]:.1f}" for n in rule["needs"]),
                "suitability": "Strong match" if avg >= 85 else "Promising",
            })
    if items:
        status, message = "ok", None
    elif not best:
        status, message = "insufficient_data", "Complete assessments to unlock suggestions."
    elif not {"squat", "situp"} <= set(best) and "jump" not in best and "run" not in best:
        status = "insufficient_data"
        message = "Complete both the squat and sit-up tests (or a jump/run test) to unlock sport suggestions."
    else:
        status, message = "no_match", f"No suggestions yet: the available rules need a best score of {MIN_SCORE}+ in each required test."
    return {"status": status, "message": message, "items": items, "disclaimer": DISCLAIMER}


def refresh(user):
    Recommendation.query.filter_by(user_id=user.id).delete()
    out = generate(user.id)
    for it in out["items"]:
        db.session.add(Recommendation(user_id=user.id, sport_name=it["sport"], reason=f'{it["reason"]} ({it["evidence"]})'))
    return out
