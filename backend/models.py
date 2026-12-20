"""Database tables: users, athlete_profiles, assessments, assessment_results, recommendations, achievements,
user_sport_preferences, workout_plans, workout_completions."""
from datetime import datetime, timezone
import json
from werkzeug.security import generate_password_hash, check_password_hash
from database import db


def utcnow():
    return datetime.now(timezone.utc).replace(tzinfo=None)  # naive UTC, what SQLite stores


def iso(dt):
    return dt.isoformat() + "Z" if dt else None


class User(db.Model):
    __tablename__ = "users"
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(80), nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(256), nullable=False)
    role = db.Column(db.String(20), nullable=False, default="athlete")  # athlete | admin
    created_at = db.Column(db.DateTime, default=utcnow)

    profile = db.relationship("AthleteProfile", backref="user", uselist=False, cascade="all, delete-orphan")
    sport_preference = db.relationship("UserSportPreference", backref="user", uselist=False, cascade="all, delete-orphan")
    assessments = db.relationship("Assessment", backref="user", cascade="all, delete-orphan")
    recommendations = db.relationship("Recommendation", backref="user", cascade="all, delete-orphan")
    achievements = db.relationship("Achievement", backref="user", cascade="all, delete-orphan")
    workout_plans = db.relationship("WorkoutPlan", backref="user", cascade="all, delete-orphan")
    workout_sessions = db.relationship("WorkoutSession", backref="user", cascade="all, delete-orphan")

    def set_password(self, raw):
        self.password_hash = generate_password_hash(raw)  # never store plain text

    def check_password(self, raw):
        return check_password_hash(self.password_hash, raw)

    def to_dict(self):  # password_hash is deliberately never exposed
        p = self.profile
        sp = self.sport_preference
        return {
            "id": self.id, "name": self.name, "email": self.email, "role": self.role,
            "created_at": iso(self.created_at),
            "profile": {"age": p.age, "college": p.college, "district": p.district} if p else None,
            "sport_preference": sp.to_dict() if sp else None,
        }


class AthleteProfile(db.Model):
    __tablename__ = "athlete_profiles"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), unique=True, nullable=False)
    age = db.Column(db.Integer, nullable=False)
    college = db.Column(db.String(100), nullable=False)
    district = db.Column(db.String(60), nullable=False)
    created_at = db.Column(db.DateTime, default=utcnow)


class UserSportPreference(db.Model):
    __tablename__ = "user_sport_preferences"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), unique=True, nullable=False)
    selected_sport = db.Column(db.String(30), nullable=False)
    experience_level = db.Column(db.String(20), nullable=False, default="beginner")
    fitness_goal = db.Column(db.String(40), nullable=False, default="general_fitness")
    training_days_per_week = db.Column(db.Integer, nullable=False, default=5)
    limitations = db.Column(db.String(250), nullable=False, default="")
    updated_at = db.Column(db.DateTime, default=utcnow, onupdate=utcnow)

    def to_dict(self):
        return {
            "selected_sport": self.selected_sport,
            "experience_level": self.experience_level,
            "fitness_goal": self.fitness_goal,
            "training_days_per_week": self.training_days_per_week,
            "limitations": self.limitations,
            "updated_at": iso(self.updated_at),
        }


class Assessment(db.Model):
    __tablename__ = "assessments"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    exercise_type = db.Column(db.String(25), nullable=False)
    duration = db.Column(db.Integer, nullable=False)  # seconds
    assessment_date = db.Column(db.DateTime, default=utcnow)
    status = db.Column(db.String(20), nullable=False, default="completed")
    result = db.relationship("AssessmentResult", backref="assessment", uselist=False, cascade="all, delete-orphan")

    def to_dict(self):
        r = self.result
        return {
            "id": self.id, "exercise_type": self.exercise_type, "duration": self.duration,
            "assessment_date": iso(self.assessment_date), "status": self.status,
            "result": {
                "total_attempts": r.total_attempts, "valid_reps": r.valid_reps, "invalid_reps": r.invalid_reps,
                "repetition_score": r.repetition_score, "form_score": r.form_score,
                "consistency_score": r.consistency_score, "final_score": r.final_score,
            } if r else None,
        }


class AssessmentResult(db.Model):
    __tablename__ = "assessment_results"
    id = db.Column(db.Integer, primary_key=True)
    assessment_id = db.Column(db.Integer, db.ForeignKey("assessments.id"), unique=True, nullable=False)
    total_attempts = db.Column(db.Integer, nullable=False)
    valid_reps = db.Column(db.Integer, nullable=False)
    invalid_reps = db.Column(db.Integer, nullable=False)
    repetition_score = db.Column(db.Float, nullable=False)
    form_score = db.Column(db.Float, nullable=False)
    consistency_score = db.Column(db.Float, nullable=False)
    final_score = db.Column(db.Float, nullable=False)


class Recommendation(db.Model):
    __tablename__ = "recommendations"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    sport_name = db.Column(db.String(120), nullable=False)
    reason = db.Column(db.Text, nullable=False)
    created_at = db.Column(db.DateTime, default=utcnow)


class Achievement(db.Model):
    __tablename__ = "achievements"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    badge_name = db.Column(db.String(80), nullable=False)
    earned_date = db.Column(db.DateTime, default=utcnow)

    def to_dict(self):
        return {"badge_name": self.badge_name, "earned_date": iso(self.earned_date)}


class WorkoutPlan(db.Model):
    __tablename__ = "workout_plans"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    sport = db.Column(db.String(30), nullable=False)
    overall_score = db.Column(db.Float, nullable=True)
    strengths_json = db.Column(db.Text, nullable=False, default="[]")
    focus_areas_json = db.Column(db.Text, nullable=False, default="[]")
    weekly_schedule_json = db.Column(db.Text, nullable=False, default="[]")
    recovery_notes = db.Column(db.Text, nullable=False, default="")
    created_at = db.Column(db.DateTime, default=utcnow)

    sessions = db.relationship("WorkoutSession", backref="plan", cascade="all, delete-orphan")

    def to_dict(self):
        return {
            "id": self.id,
            "sport": self.sport,
            "overall_score": self.overall_score,
            "strengths": json.loads(self.strengths_json),
            "focus_areas": json.loads(self.focus_areas_json),
            "weekly_schedule": json.loads(self.weekly_schedule_json),
            "recovery_notes": self.recovery_notes,
            "created_at": iso(self.created_at),
        }


class WorkoutSession(db.Model):
    __tablename__ = "workout_sessions"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    plan_id = db.Column(db.Integer, db.ForeignKey("workout_plans.id"), nullable=False, index=True)
    day_name = db.Column(db.String(20), nullable=False)
    exercise_name = db.Column(db.String(120), nullable=False)
    verification_mode = db.Column(db.String(30), nullable=False)  # camera_verified | manual_verified
    target_sets = db.Column(db.Integer, nullable=False, default=1)
    completed_sets = db.Column(db.Integer, nullable=False, default=1)
    target_reps = db.Column(db.Integer, nullable=False, default=0)
    verified_reps = db.Column(db.Integer, nullable=False, default=0)
    verified_duration = db.Column(db.Integer, nullable=False, default=0)  # seconds
    form_score = db.Column(db.Float, nullable=True)
    completed_date = db.Column(db.String(20), nullable=False)
    completed_at = db.Column(db.DateTime, default=utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "plan_id": self.plan_id,
            "day_name": self.day_name,
            "exercise_name": self.exercise_name,
            "verification_mode": self.verification_mode,
            "target_sets": self.target_sets,
            "completed_sets": self.completed_sets,
            "target_reps": self.target_reps,
            "verified_reps": self.verified_reps,
            "verified_duration": self.verified_duration,
            "form_score": self.form_score,
            "completed_date": self.completed_date,
            "completed_at": iso(self.completed_at),
        }
