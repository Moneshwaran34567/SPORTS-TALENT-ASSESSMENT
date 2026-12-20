"""Small helpers shared by route modules."""
from flask import jsonify
from flask_jwt_extended import get_jwt_identity
from database import db
from models import User


def error(message, status=400, **extra):
    return jsonify({"error": message, **extra}), status


def current_user():
    uid = get_jwt_identity()
    return db.session.get(User, int(uid)) if uid else None


def clean_profile(data, require_all=True):
    """Validate profile fields. Returns (clean_values, errors_by_field)."""
    out, errors = {}, {}
    for field, (lo, hi) in {"name": (2, 80), "college": (2, 100), "district": (2, 60)}.items():
        if require_all or field in data:
            v = str(data.get(field, "")).strip()
            if lo <= len(v) <= hi:
                out[field] = v
            else:
                errors[field] = f"{field.capitalize()} must be {lo}-{hi} characters."
    if require_all or "age" in data:
        try:
            age = int(data.get("age"))
        except (TypeError, ValueError):
            age = None
        if age is None or not 8 <= age <= 80:
            errors["age"] = "Age must be a number between 8 and 80."
        else:
            out["age"] = age
    return out, errors
