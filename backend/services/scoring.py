"""
Server-side scoring for all 10 fitness assessments.
The browser sends raw measurements (rep depths/durations, hold stability, or physical measurement values);
the server validates them and RECALCULATES every score.

Rep-based Score = 0.40 * Repetition + 0.30 * Form + 0.30 * Consistency (0-100)
Hold/Measurement-based Score = transparent norm-referenced calculation (0-100)
"""
import statistics

WEIGHTS = {"repetition": 0.40, "form": 0.30, "consistency": 0.30}

EXERCISES = {
    "squat": {"label": "Squat Assessment", "mode": "rep", "base_target": 15, "flexed": 90, "min_rep_sec": 0.9},
    "situp": {"label": "Sit-up Assessment", "mode": "rep", "base_target": 15, "flexed": 75, "min_rep_sec": 0.9},
    "jump": {"label": "Vertical Jump Assessment", "mode": "rep", "base_target": 12, "flexed": 80, "min_rep_sec": 0.55},
    "run": {"label": "Short Run Assessment", "mode": "rep", "base_target": 45, "flexed": 105, "min_rep_sec": 0.25},
    "pushup": {"label": "Push-up Assessment", "mode": "rep", "base_target": 15, "flexed": 95, "min_rep_sec": 0.7},
    "plank": {"label": "Plank Assessment", "mode": "hold", "base_target": 60, "unit": "seconds", "min_val": 5, "max_val": 300},
    "balance": {"label": "Balance Assessment", "mode": "hold", "base_target": 45, "unit": "seconds", "min_val": 5, "max_val": 180},
    "flexibility": {"label": "Flexibility Assessment", "mode": "measure", "unit": "cm", "min_val": -15, "max_val": 60, "target": 30, "floor": 0},
    "agility": {"label": "Agility Assessment", "mode": "measure", "unit": "seconds", "min_val": 5.0, "max_val": 40.0, "target": 9.5, "floor": 20.0, "inverse": True},
    "cardio": {"label": "Cardiovascular Endurance", "mode": "measure", "unit": "meters", "min_val": 200, "max_val": 4000, "target": 2400, "floor": 800},
}

MIN_DURATION = 5
MAX_DURATION = 900
MIN_REP_SECONDS = 0.9
MAX_REP_SECONDS = 30


def clamp(x, lo=0.0, hi=100.0):
    return max(lo, min(hi, x))


def target_reps(exercise, duration):
    ex = EXERCISES[exercise]
    if ex["mode"] == "rep":
        return max(1, round(ex["base_target"] * duration / 60))
    if ex["mode"] == "hold":
        return ex["base_target"]
    return round(ex["target"])


def repetition_score(valid, target):
    return clamp(100.0 * valid / target)


def form_score(exercise, valid, invalid, depths):
    total = valid + invalid
    if total == 0 or valid == 0:
        return 0.0
    completion = 100.0 * valid / total
    ideal = EXERCISES[exercise]["flexed"] - 10
    quality = statistics.fmean(clamp(100 - max(0, d - ideal) * 3) for d in depths)
    return clamp(0.6 * completion + 0.4 * quality)


def consistency_score(depths, durations):
    if len(durations) < 3:
        return 0.0
    cv_t = statistics.pstdev(durations) / statistics.fmean(durations)
    cv_d = statistics.pstdev(depths) / statistics.fmean(depths)
    return clamp(100 - cv_t * 100 * 0.8 - cv_d * 100 * 1.5)


def category(score):
    if score >= 85:
        return "Excellent"
    if score >= 70:
        return "Strong"
    if score >= 50:
        return "Developing"
    return "Getting started"


def evaluate(exercise, duration, valid, invalid, depths, durations, measurement=None, stability=None):
    ex = EXERCISES[exercise]
    target = target_reps(exercise, duration)

    if ex["mode"] == "rep":
        rep = repetition_score(valid, target)
        form = form_score(exercise, valid, invalid, depths)
        cons = consistency_score(depths, durations)
        final = WEIGHTS["repetition"] * rep + WEIGHTS["form"] * form + WEIGHTS["consistency"] * cons
    elif ex["mode"] == "hold":
        hold_sec = measurement if measurement is not None else valid
        rep = clamp(100.0 * hold_sec / ex["base_target"])
        form = clamp(float(stability if stability is not None else 85.0))
        cons = clamp(0.5 * rep + 0.5 * form)
        final = 0.50 * rep + 0.30 * form + 0.20 * cons
    else:
        val = float(measurement)
        if ex.get("inverse"):
            # Lower time is better (e.g. agility shuttle run)
            rep = clamp(100.0 * (ex["floor"] - val) / (ex["floor"] - ex["target"]))
        else:
            rep = clamp(100.0 * (val - ex["floor"]) / (ex["target"] - ex["floor"]))
        form = rep
        cons = rep
        final = rep

    return {
        "target_reps": target,
        "repetition_score": round(rep, 1),
        "form_score": round(form, 1),
        "consistency_score": round(cons, 1),
        "final_score": round(clamp(final), 1),
        "category": category(final),
    }


def _num(data, key, lo, hi, integer=False):
    v = data.get(key)
    if isinstance(v, bool) or not isinstance(v, (int, float)):
        raise ValueError(f"'{key}' must be a number.")
    if integer and int(v) != v:
        raise ValueError(f"'{key}' must be a whole number.")
    if not lo <= v <= hi:
        raise ValueError(f"'{key}' must be between {lo} and {hi}.")
    return int(v) if integer else float(v)


def validate_submission(data):
    """Return a cleaned dict or raise ValueError with a user-readable message."""
    exercise = data.get("exercise_type")
    if exercise not in EXERCISES:
        raise ValueError(f"exercise_type must be one of: {', '.join(EXERCISES)}.")

    ex = EXERCISES[exercise]

    if ex["mode"] == "rep":
        duration = _num(data, "duration", 20, 300, integer=True)
        valid = _num(data, "valid_reps", 0, 500, integer=True)
        invalid = _num(data, "invalid_reps", 0, 500, integer=True)
        total = _num(data, "total_attempts", 1, 1000, integer=True)
        if valid + invalid != total:
            raise ValueError("total_attempts must equal valid_reps + invalid_reps.")
        depths, durations = data.get("rep_depths"), data.get("rep_durations")
        if not isinstance(depths, list) or not isinstance(durations, list):
            raise ValueError("rep_depths and rep_durations must be lists.")
        if len(depths) != valid or len(durations) != valid:
            raise ValueError("rep_depths and rep_durations need one entry per valid rep.")
        try:
            depths = [float(x) for x in depths]
            durations = [float(x) for x in durations]
        except (TypeError, ValueError):
            raise ValueError("rep_depths and rep_durations must contain numbers.")
        if any(not 0 < d <= 180 for d in depths):
            raise ValueError("Rep depth angles must be between 0 and 180 degrees.")
        min_rep_sec = ex.get("min_rep_sec", MIN_REP_SECONDS)
        if any(not min_rep_sec <= t <= MAX_REP_SECONDS for t in durations):
            raise ValueError("A rep duration is outside the plausible range.")
        if sum(durations) > duration + 2:
            raise ValueError("Total rep time exceeds the test duration.")
        return {
            "exercise": exercise, "duration": duration, "valid": valid, "invalid": invalid,
            "total": total, "depths": depths, "durations": durations,
            "measurement": None, "stability": None,
        }

    if ex["mode"] == "hold":
        val = _num(data, "measurement_value", ex["min_val"], ex["max_val"], integer=False)
        stability = data.get("stability_score", 85.0)
        if isinstance(stability, bool) or not isinstance(stability, (int, float)) or not 0 <= stability <= 100:
            raise ValueError("stability_score must be between 0 and 100.")
        duration = max(1, int(round(val)))
        return {
            "exercise": exercise, "duration": duration, "valid": duration, "invalid": 0,
            "total": duration, "depths": [], "durations": [],
            "measurement": float(val), "stability": float(stability),
        }

    # Measurement-based assessment (flexibility, agility, cardio)
    val = _num(data, "measurement_value", ex["min_val"], ex["max_val"], integer=False)
    duration = int(data.get("duration") or 60)
    if duration < 1 or duration > MAX_DURATION:
        duration = 60
    return {
        "exercise": exercise, "duration": duration, "valid": 1, "invalid": 0,
        "total": 1, "depths": [], "durations": [],
        "measurement": float(val), "stability": None,
    }
