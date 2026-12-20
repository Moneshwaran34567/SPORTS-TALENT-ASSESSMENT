"""Central configuration. Values come from environment variables (see .env.example)."""
import os
from datetime import timedelta
from dotenv import load_dotenv

load_dotenv()


class Config:
    SECRET_KEY = os.environ.get("SECRET_KEY", "dev-only-secret-change-me-before-deploying-0123456789")
    JWT_SECRET_KEY = os.environ.get("JWT_SECRET_KEY", SECRET_KEY)
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(hours=12)
    # Relative SQLite paths are created inside backend/instance/ by Flask-SQLAlchemy.
    SQLALCHEMY_DATABASE_URI = os.environ.get("DATABASE_URL", "sqlite:///sportiq.db")
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    # Comma-separated list. Not needed when the frontend uses the Vite proxy (/api).
    CORS_ORIGINS = [o.strip() for o in os.environ.get("FRONTEND_ORIGIN", "http://localhost:5173").split(",") if o.strip()]
    ADMIN_EMAIL = os.environ.get("ADMIN_EMAIL", "admin@sportiq.demo")
    ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD", "Admin@12345")
