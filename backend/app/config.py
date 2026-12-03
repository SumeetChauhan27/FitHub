from __future__ import annotations

import os
from functools import lru_cache
from pydantic import BaseModel, Field

VALID_APP_ENVS = {"development", "test", "staging", "production"}
_ENV_ALIASES = {
    "dev": "development",
    "local": "development",
    "testing": "test",
    "stage": "staging",
    "prod": "production",
}


def normalize_app_env(raw: str | None) -> str:
    val = (raw or "development").strip().lower()
    return _ENV_ALIASES.get(val, val)


class Settings(BaseModel):
    app_name: str = "FitHub AI Fitness Platform"
    app_version: str = "1.0.0"
    app_env: str = Field(default_factory=lambda: normalize_app_env(os.getenv("FITHUB_ENV", "development")))
    database_url: str = Field(default_factory=lambda: os.getenv("FITHUB_DATABASE_URL", "sqlite:///./fithub.db"))
    jwt_secret: str = Field(
        default_factory=lambda: os.getenv(
            "FITHUB_JWT_SECRET",
            "fithub-dev-secret-key-change-in-production-32bytes!",
        )
    )
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = Field(default_factory=lambda: int(os.getenv("FITHUB_JWT_EXPIRE_MINUTES", "1440")))
    free_custom_routine_limit: int = 3
    free_ai_coach_daily_limit: int = 5
    allow_demo_profiles: bool = Field(
        default_factory=lambda: os.getenv("FITHUB_ALLOW_DEMO_PROFILES", "false").strip().lower() == "true"
    )
    # Merchant Payment Gateway (Razorpay Subscriptions / UPI AutoPay)
    razorpay_key_id: str = Field(default_factory=lambda: os.getenv("RAZORPAY_KEY_ID", ""))
    razorpay_key_secret: str = Field(default_factory=lambda: os.getenv("RAZORPAY_KEY_SECRET", ""))
    razorpay_webhook_secret: str = Field(default_factory=lambda: os.getenv("RAZORPAY_WEBHOOK_SECRET", ""))
    merchant_account_label: str = Field(
        default_factory=lambda: os.getenv("FITHUB_MERCHANT_ACCOUNT", "FitHub Merchant Account (Link Bank KYC in Gateway)")
    )
    pro_monthly_inr: int = 99
    pro_annual_inr: int = 1099

    def model_post_init(self, __context: object) -> None:
        self.app_env = normalize_app_env(self.app_env)
        if self.app_env not in VALID_APP_ENVS:
            raise ValueError(f"Unsupported FITHUB_ENV '{self.app_env}'. Expected one of: {sorted(VALID_APP_ENVS)}")
        if self.app_env in ("staging", "production") and self.allow_demo_profiles:
            raise ValueError("FITHUB_ALLOW_DEMO_PROFILES cannot be enabled in staging or production")

    @property
    def is_demo_allowed(self) -> bool:
        return self.allow_demo_profiles and self.app_env in ("development", "test")


@lru_cache
def get_settings() -> Settings:
    return Settings()
