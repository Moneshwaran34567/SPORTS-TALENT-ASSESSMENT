"""Registration and login."""
import re
from flask import Blueprint, jsonify, request
from flask_jwt_extended import create_access_token
from database import db
from models import AthleteProfile, User
from routes.helpers import clean_profile, error

bp = Blueprint("auth", __name__, url_prefix="/api")
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


@bp.post("/register")
def register():
    data = request.get_json(silent=True) or {}
    clean, errors = clean_profile(data)
    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))
    if not EMAIL_RE.match(email) or len(email) > 120:
        errors["email"] = "Enter a valid email address."
    if len(password) < 8 or not re.search(r"[A-Za-z]", password) or not re.search(r"\d", password):
        errors["password"] = "Password needs at least 8 characters with a letter and a number."
    if errors:
        return error("Please fix the highlighted fields.", 422, fields=errors)
    if User.query.filter_by(email=email).first():
        return error("An account with this email already exists.", 409, fields={"email": "Email already registered."})
    user = User(name=clean["name"], email=email, role="athlete")
    user.set_password(password)
    user.profile = AthleteProfile(age=clean["age"], college=clean["college"], district=clean["district"])
    db.session.add(user)
    db.session.commit()
    return jsonify({"token": create_access_token(identity=str(user.id)), "user": user.to_dict()}), 201


@bp.post("/login")
def login():
    data = request.get_json(silent=True) or {}
    user = User.query.filter_by(email=str(data.get("email", "")).strip().lower()).first()
    if not user or not user.check_password(str(data.get("password", ""))):
        return error("Incorrect email or password.", 401)  # same message for both cases on purpose
    return jsonify({"token": create_access_token(identity=str(user.id)), "user": user.to_dict()})
