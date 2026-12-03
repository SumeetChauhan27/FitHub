from __future__ import annotations

import os
from functools import lru_cache
from pydantic import BaseModel


class Settings(BaseModel):
    app_name: str = "FitHub AI Fitness Platform"
    app_version: str = "1.0.0"
    database_url: str = os.getenv("FITHUB_DATABASE_URL", "sqlite:///./fithub.db")
    jwt_secret: str = os.getenv(
        "FITHUB_JWT_SECRET",
        "fithub-dev-secret-key-change-in-production-32bytes!",
    )
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = int(os.getenv("FITHUB_JWT_EXPIRE_MINUTES", "1440"))
    free_custom_routine_limit: int = 3
    free_ai_coach_daily_limit: int = 5
    allow_demo_profiles: bool = os.getenv("FITHUB_ALLOW_DEMO_PROFILES", "true").lower() == "true"
    # Merchant Payment Gateway (Razorpay Subscriptions / UPI AutoPay)
    razorpay_key_id: str = os.getenv("RAZORPAY_KEY_ID", "")
    razorpay_key_secret: str = os.getenv("RAZORPAY_KEY_SECRET", "")
    razorpay_webhook_secret: str = os.getenv("RAZORPAY_WEBHOOK_SECRET", "")
    merchant_account_label: str = os.getenv("FITHUB_MERCHANT_ACCOUNT", "FitHub Merchant Account (Link Bank KYC in Gateway)")
    pro_monthly_inr: int = 99
    pro_annual_inr: int = 1099


@lru_cache
def get_settings() -> Settings:
    return Settings()
