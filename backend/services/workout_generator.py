"""
Personalized Daily & 7-Day Weekly Workout Plan Generator.
Every exercise includes target_sets, target_reps, rest_seconds, exercise_type, verification_type ('camera' | 'manual'),
purpose, and safety_guidance so the frontend can run live camera verification where supported.
"""
from services.recommendations import SPORTS, analyze_fitness

DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]

WARMUP_POOL = [
    {"name": "High-Knee March Warm-up", "exercise_type": "run", "verification_type": "camera",
     "purpose": "Elevate heart rate and activate hip flexors before main training.",
     "description": "Controlled high-knee marching/jogging in place.",
     "target_area": "Warm-up · Mobility", "target_sets": 1, "target_reps": 12, "duration_or_reps": "12 strides",
     "sets": 1, "rest_seconds": 30, "rest": "30s",
     "instructions": "Drive knees up toward hip level with upright posture.",
     "safety_guidance": "Keep pace controlled; stop if you feel joint pain.",
     "difficulty": "Beginner", "phase": "warmup"},
]

COOLDOWN_POOL = [
    {"name": "Static Stretch & Recovery Breathing", "exercise_type": "manual", "verification_type": "manual",
     "purpose": "Lower heart rate and restore muscle length after training.",
     "description": "Hamstring, quad, hip flexor, and shoulder stretches.",
     "target_area": "Cool-down · Flexibility", "target_sets": 1, "target_reps": 60, "duration_or_reps": "60s",
     "sets": 1, "rest_seconds": 0, "rest": "None",
     "instructions": "Hold each stretch 20–30 seconds without bouncing.",
     "safety_guidance": "Never stretch to the point of sharp pain.",
     "difficulty": "Beginner", "phase": "cooldown"},
]

EXERCISE_LIBRARY = {
    "strength": [
        {"name": "Bodyweight Squats", "exercise_type": "squat", "verification_type": "camera",
         "purpose": "Build lower-body strength and knee stability.",
         "description": "Full-depth squats focusing on knee tracking and upright chest.",
         "target_area": "Strength · Quads & Glutes", "target_sets": 3, "target_reps": 10, "duration_or_reps": "10 reps",
         "sets": 3, "rest_seconds": 60, "rest": "60s",
         "instructions": "Lower until thighs are parallel, pause briefly, and stand fully up.",
         "safety_guidance": "Keep heels flat; stop if you feel sharp knee pain.",
         "difficulty": "Beginner", "phase": "main", "tags": ["knee"]},
        {"name": "Controlled Push-ups", "exercise_type": "pushup", "verification_type": "camera",
         "purpose": "Develop upper-body pressing strength and shoulder stability.",
         "description": "Chest-to-floor push-ups with straight body alignment.",
         "target_area": "Strength · Chest & Triceps", "target_sets": 3, "target_reps": 8, "duration_or_reps": "8 reps",
         "sets": 3, "rest_seconds": 60, "rest": "60s",
         "instructions": "Keep core braced and lower until elbows reach ~90 degrees.",
         "safety_guidance": "Avoid flaring elbows; stop if shoulder pain occurs.",
         "difficulty": "Beginner", "phase": "main", "tags": ["shoulder"]},
    ],
    "core_stability": [
        {"name": "Forearm Plank Hold", "exercise_type": "plank", "verification_type": "camera",
         "purpose": "Strengthen deep core stabilizers for posture and force transfer.",
         "description": "Isometric core brace keeping shoulders, hips, and ankles aligned.",
         "target_area": "Core Stability", "target_sets": 2, "target_reps": 30, "duration_or_reps": "30s hold",
         "sets": 2, "rest_seconds": 45, "rest": "45s",
         "instructions": "Squeeze glutes and abs; keep hips level.",
         "safety_guidance": "Stop immediately if your lower back sags or aches.",
         "difficulty": "Beginner", "phase": "main", "tags": ["back"]},
        {"name": "Controlled Sit-ups", "exercise_type": "situp", "verification_type": "camera",
         "purpose": "Build anterior core endurance.",
         "description": "Full-range trunk flexion with controlled lowering.",
         "target_area": "Core Endurance", "target_sets": 2, "target_reps": 10, "duration_or_reps": "10 reps",
         "sets": 2, "rest_seconds": 45, "rest": "45s",
         "instructions": "Exhale on the way up and lower under control.",
         "safety_guidance": "Do not pull on your neck.",
         "difficulty": "Beginner", "phase": "main", "tags": ["back"]},
    ],
    "explosive_power": [
        {"name": "Countermovement Vertical Jumps", "exercise_type": "jump", "verification_type": "camera",
         "purpose": "Improve vertical takeoff power and soft landing mechanics.",
         "description": "Explosive vertical jumps with full recovery between reps.",
         "target_area": "Explosive Power", "target_sets": 2, "target_reps": 6, "duration_or_reps": "6 jumps",
         "sets": 2, "rest_seconds": 60, "rest": "60s",
         "instructions": "Bend knees to load, jump straight up, and land softly.",
         "safety_guidance": "Land with soft knees; stop if ankles or knees feel unstable.",
         "difficulty": "Intermediate", "phase": "main", "tags": ["knee"]},
    ],
    "agility": [
        {"name": "5-10-5 Shuttle Sprints", "exercise_type": "manual", "verification_type": "manual",
         "purpose": "Train rapid deceleration and change-of-direction agility.",
         "description": "Timed lateral shuttle sprints between cones.",
         "target_area": "Agility", "target_sets": 3, "target_reps": 30, "duration_or_reps": "30s drill",
         "sets": 3, "rest_seconds": 60, "rest": "60s",
         "instructions": "Drop hips low when planting to change direction.",
         "safety_guidance": "Use a non-slip surface with clear space.",
         "difficulty": "Intermediate", "phase": "main", "tags": ["knee"]},
    ],
    "speed": [
        {"name": "High-Knee Sprint Intervals", "exercise_type": "run", "verification_type": "camera",
         "purpose": "Increase stride frequency and sprint hip-drive mechanics.",
         "description": "Fast alternating high-knee sprint strides in place.",
         "target_area": "Speed", "target_sets": 2, "target_reps": 20, "duration_or_reps": "20 strides",
         "sets": 2, "rest_seconds": 45, "rest": "45s",
         "instructions": "Drive knees up to hip height and pump arms rapidly.",
         "safety_guidance": "Stay light on the balls of your feet.",
         "difficulty": "Intermediate", "phase": "main", "tags": []},
    ],
    "endurance": [
        {"name": "Tempo Aerobic Conditioning", "exercise_type": "manual", "verification_type": "manual",
         "purpose": "Build cardiovascular stamina for sustained match play.",
         "description": "Continuous steady-pace run or step conditioning.",
         "target_area": "Endurance", "target_sets": 1, "target_reps": 300, "duration_or_reps": "5 mins",
         "sets": 1, "rest_seconds": 0, "rest": "None",
         "instructions": "Maintain a steady pace where you can still speak short phrases.",
         "safety_guidance": "Stop if dizzy, lightheaded, or overly breathless.",
         "difficulty": "Beginner", "phase": "main", "tags": []},
    ],
    "balance": [
        {"name": "Single-Leg Balance Hold", "exercise_type": "balance", "verification_type": "camera",
         "purpose": "Improve ankle stability and single-leg proprioception.",
         "description": "Hold steady single-leg stance in front of camera.",
         "target_area": "Balance", "target_sets": 2, "target_reps": 25, "duration_or_reps": "25s hold",
         "sets": 2, "rest_seconds": 30, "rest": "30s",
         "instructions": "Fix gaze ahead and keep standing knee slightly soft.",
         "safety_guidance": "Stand near a wall or chair for safety if needed.",
         "difficulty": "Beginner", "phase": "main", "tags": []},
    ],
    "flexibility": [
        {"name": "Mobility & Hamstring Flow", "exercise_type": "manual", "verification_type": "manual",
         "purpose": "Increase hip and hamstring range of motion.",
         "description": "Controlled dynamic lunges and hamstring openers.",
         "target_area": "Flexibility", "target_sets": 2, "target_reps": 45, "duration_or_reps": "45s flow",
         "sets": 2, "rest_seconds": 30, "rest": "30s",
         "instructions": "Move slowly and breathe deeply into each stretch.",
         "safety_guidance": "Never bounce into a stretch.",
         "difficulty": "Beginner", "phase": "main", "tags": []},
    ],
    "coordination": [
        {"name": "Quick-Feet Stride Cadence", "exercise_type": "run", "verification_type": "camera",
         "purpose": "Sharpen neuromuscular footwork rhythm and coordination.",
         "description": "Rhythmic high-knee footwork in front of camera.",
         "target_area": "Coordination", "target_sets": 2, "target_reps": 18, "duration_or_reps": "18 strides",
         "sets": 2, "rest_seconds": 40, "rest": "40s",
         "instructions": "Alternate legs smoothly at a steady rhythm.",
         "safety_guidance": "Keep knees aligned over toes.",
         "difficulty": "Beginner", "phase": "main", "tags": []},
    ],
}

SPORT_DRILLS = {
    "cricket": {"name": "Cricket Fielding Agility & Squat Pickups", "exercise_type": "squat", "verification_type": "camera",
                "purpose": "Build low fielding posture and quick-pickup leg endurance.",
                "description": "Low athletic squat pickups simulating fast ground-fielding.",
                "target_area": "Cricket · Fielding", "target_sets": 2, "target_reps": 10, "duration_or_reps": "10 reps",
                "sets": 2, "rest_seconds": 45, "rest": "45s",
                "instructions": "Drop hips low with chest up and stand explosively.",
                "safety_guidance": "Keep back flat while lowering.", "difficulty": "Intermediate", "phase": "sport"},
    "football": {"name": "Football Sprint Cadence & Cut Prep", "exercise_type": "run", "verification_type": "camera",
                 "purpose": "Improve match-pace stride turnover and ankle stiffness.",
                 "description": "High-tempo sprint strides in place.",
                 "target_area": "Football · Speed", "target_sets": 2, "target_reps": 24, "duration_or_reps": "24 strides",
                 "sets": 2, "rest_seconds": 45, "rest": "45s",
                 "instructions": "Drive knees quickly and stay on mid-foot.",
                 "safety_guidance": "Stop if calves feel tight.", "difficulty": "Intermediate", "phase": "sport"},
    "basketball": {"name": "Basketball Rebound Vertical Jumps", "exercise_type": "jump", "verification_type": "camera",
                   "purpose": "Increase rebound jump height and landing control.",
                   "description": "Repeated maximal vertical jumps.",
                   "target_area": "Basketball · Power", "target_sets": 2, "target_reps": 8, "duration_or_reps": "8 jumps",
                   "sets": 2, "rest_seconds": 60, "rest": "60s",
                   "instructions": "Reach high at peak and land softly.",
                   "safety_guidance": "Ensure clear overhead space.", "difficulty": "Intermediate", "phase": "sport"},
    "volleyball": {"name": "Volleyball Block & Approach Jumps", "exercise_type": "jump", "verification_type": "camera",
                   "purpose": "Build net-block vertical explosiveness.",
                   "description": "Controlled vertical block jumps.",
                   "target_area": "Volleyball · Power", "target_sets": 2, "target_reps": 8, "duration_or_reps": "8 jumps",
                   "sets": 2, "rest_seconds": 60, "rest": "60s",
                   "instructions": "Explode straight upward and stabilize landing.",
                   "safety_guidance": "Land on both feet evenly.", "difficulty": "Intermediate", "phase": "sport"},
    "badminton": {"name": "Badminton Split-Step & Balance Holds", "exercise_type": "balance", "verification_type": "camera",
                  "purpose": "Strengthen lunge recovery and single-leg court stability.",
                  "description": "Single-leg balance holds for court stability.",
                  "target_area": "Badminton · Balance", "target_sets": 2, "target_reps": 25, "duration_or_reps": "25s hold",
                  "sets": 2, "rest_seconds": 30, "rest": "30s",
                  "instructions": "Hold steady upright balance without hopping.",
                  "safety_guidance": "Keep knee aligned over foot.", "difficulty": "Intermediate", "phase": "sport"},
    "athletics": {"name": "Athletics Drive-Phase High Knees", "exercise_type": "run", "verification_type": "camera",
                  "purpose": "Reinforce sprint knee drive and posture.",
                  "description": "High-knee sprint mechanics drill.",
                  "target_area": "Athletics · Sprint", "target_sets": 2, "target_reps": 25, "duration_or_reps": "25 strides",
                  "sets": 2, "rest_seconds": 50, "rest": "50s",
                  "instructions": "Drive arms from cheek to hip with tall torso.",
                  "safety_guidance": "Stop if hamstring tightness appears.", "difficulty": "Intermediate", "phase": "sport"},
    "tennis": {"name": "Tennis Core Rotational Plank", "exercise_type": "plank", "verification_type": "camera",
               "purpose": "Build trunk stability for powerful groundstrokes.",
               "description": "Isometric plank hold for core endurance.",
               "target_area": "Tennis · Core", "target_sets": 2, "target_reps": 30, "duration_or_reps": "30s hold",
               "sets": 2, "rest_seconds": 45, "rest": "45s",
               "instructions": "Hold a straight line from shoulders to ankles.",
               "safety_guidance": "Keep hips level.", "difficulty": "Intermediate", "phase": "sport"},
    "hockey": {"name": "Hockey Low-Stance Endurance Squats", "exercise_type": "squat", "verification_type": "camera",
               "purpose": "Build quad endurance for low stick-dribbling posture.",
               "description": "Controlled squats for turf endurance.",
               "target_area": "Hockey · Lower Body", "target_sets": 2, "target_reps": 12, "duration_or_reps": "12 reps",
               "sets": 2, "rest_seconds": 45, "rest": "45s",
               "instructions": "Sit into full squat depth and drive up smoothly.",
               "safety_guidance": "Keep chest lifted.", "difficulty": "Intermediate", "phase": "sport"},
}


def _filter_safe(exercises, limitations, age, experience):
    lim = (limitations or "").lower()
    out = []
    for ex in exercises:
        tags = ex.get("tags", [])
        if "knee" in lim and "knee" in tags:
            continue
        if "back" in lim and "back" in tags:
            continue
        if "shoulder" in lim and "shoulder" in tags:
            continue
        item = {k: v for k, v in ex.items() if k != "tags"}
        if age and (age < 15 or age > 55):
            item["target_sets"] = max(1, item["target_sets"] - 1)
            item["sets"] = item["target_sets"]
            item["difficulty"] = "Beginner"
        elif experience == "advanced":
            item["target_sets"] = item["target_sets"] + 1
            item["sets"] = item["target_sets"]
            item["difficulty"] = "Advanced"
        out.append(item)
    return out


def generate_plan(user, pref):
    sport_id = pref.selected_sport if pref else "athletics"
    sport_info = SPORTS.get(sport_id, SPORTS["athletics"])
    experience = pref.experience_level if pref else "beginner"
    goal = pref.fitness_goal if pref else "general_fitness"
    days_per_week = max(2, min(7, pref.training_days_per_week if pref else 5))
    limitations = pref.limitations if pref else ""
    age = user.profile.age if user.profile else 20

    analysis = analyze_fitness(user.id, sport_id)

    weak_keys = [a["key"] for a in analysis["areas_to_improve"]]
    sport_keys = [k for k, v in sorted(sport_info["weights"].items(), key=lambda kv: -kv[1]) if v > 0]
    ordered_keys = []
    for k in weak_keys + sport_keys + ["strength", "core_stability", "endurance", "flexibility"]:
        if k not in ordered_keys:
            ordered_keys.append(k)

    rest_indices = {6} if days_per_week == 6 else (
        {2, 6} if days_per_week == 5 else (
            {1, 3, 6} if days_per_week == 4 else (
                {1, 3, 5, 6} if days_per_week <= 3 else set()
            )
        )
    )
    schedule = []
    focus_idx = 0

    for idx, day in enumerate(DAYS):
        if idx in rest_indices:
            schedule.append({
                "day": day,
                "focus": "Active Recovery & Rest" if idx != 6 else "Full Rest Day",
                "is_rest": True,
                "exercises": [
                    {"name": "Light Walk & Gentle Mobility", "exercise_type": "manual", "verification_type": "manual",
                     "purpose": "Promote blood flow and recovery between training days.",
                     "description": "20-minute easy walk and gentle stretching.",
                     "target_area": "Recovery", "target_sets": 1, "target_reps": 120, "duration_or_reps": "2 mins mobility",
                     "sets": 1, "rest_seconds": 0, "rest": "None",
                     "instructions": "Keep effort very light; focus on hydration and sleep.",
                     "safety_guidance": "Rest completely if fatigued.", "difficulty": "Beginner", "phase": "cooldown"}
                ] if idx != 6 else [],
            })
            continue

        key = ordered_keys[focus_idx % len(ordered_keys)]
        focus_idx += 1
        pool = EXERCISE_LIBRARY.get(key, EXERCISE_LIBRARY["strength"])
        main_exs = _filter_safe(pool, limitations, age, experience)
        if not main_exs:
            main_exs = _filter_safe(EXERCISE_LIBRARY["flexibility"], "", age, experience)

        sport_drill = dict(SPORT_DRILLS.get(sport_id, SPORT_DRILLS["athletics"]))
        day_exercises = [dict(w) for w in WARMUP_POOL] + main_exs + [sport_drill] + [dict(c) for c in COOLDOWN_POOL]

        schedule.append({
            "day": day,
            "focus": f"{key.replace('_', ' ').title()} & {sport_info['name']} Practice",
            "is_rest": False,
            "exercises": day_exercises,
        })

    recovery_notes = (
        f"Plan tailored for {sport_info['name']} ({experience}, goal: {goal.replace('_', ' ')}, age {age}). "
        f"Includes {7 - len(rest_indices)} training days and {len(rest_indices)} recovery/rest days. "
        "All camera-supported exercises require live pose verification before being recorded."
    )

    return {
        "sport": sport_id,
        "overall_score": analysis["overall_score"],
        "strengths": [s["label"] for s in analysis["strengths"]],
        "focus_areas": [a["label"] for a in analysis["areas_to_improve"]] or sport_info["priorities"][:2],
        "weekly_schedule": schedule,
        "recovery_notes": recovery_notes,
    }
