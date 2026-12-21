from __future__ import annotations

import os
from functools import lru_cache
from pydantic import BaseModel, Field

VALID_APP_ENVS = {"development", "test", "staging", "production"}
DEV_JWT_FALLBACK = "fithub-dev-secret-key-change-in-production-32bytes!"
_PLACEHOLDER_PREFIXES = ("replace-with-", "change-me")
_DEV_DEFAULT_CORS_ORIGINS = [
    "http://localhost:8000",
    "http://127.0.0.1:8000",
    "http://localhost:8081",
    "http://127.0.0.1:8081",
    "http://localhost:19006",
]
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


def parse_cors_origins(raw: str | None, app_env: str) -> list[str]:
    if raw is None or not raw.strip():
        return list(_DEV_DEFAULT_CORS_ORIGINS) if app_env in ("development", "test") else []
    return [origin.strip() for origin in raw.split(",") if origin.strip()]


class Settings(BaseModel):
    app_name: str = "FitHub AI Fitness Platform"
    app_version: str = "1.0.0"
    app_env: str = Field(default_factory=lambda: normalize_app_env(os.getenv("FITHUB_ENV", "development")))
    database_url: str = Field(default_factory=lambda: os.getenv("FITHUB_DATABASE_URL", "sqlite:///./fithub.db"))
    jwt_secret: str = Field(default_factory=lambda: os.getenv("FITHUB_JWT_SECRET", DEV_JWT_FALLBACK))
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = Field(default_factory=lambda: int(os.getenv("FITHUB_JWT_EXPIRE_MINUTES", "1440")))
    cors_origins: list[str] = Field(
        default_factory=lambda: parse_cors_origins(
            os.getenv("FITHUB_CORS_ORIGINS"),
            normalize_app_env(os.getenv("FITHUB_ENV", "development")),
        )
    )
    free_custom_routine_limit: int = 3
    free_ai_coach_daily_limit: int = 5
    allow_demo_profiles: bool = Field(
        default_factory=lambda: os.getenv("FITHUB_ALLOW_DEMO_PROFILES", "false").strip().lower() == "true"
    )
    private_invite_only: bool = Field(
        default_factory=lambda: os.getenv("FITHUB_PRIVATE_INVITE_ONLY", "false").strip().lower() == "true"
    )
    payments_enabled: bool = Field(
        default_factory=lambda: os.getenv("FITHUB_PAYMENTS_ENABLED", "false").strip().lower() == "true"
    )
    require_https: bool = Field(
        default_factory=lambda: os.getenv("FITHUB_REQUIRE_HTTPS", "false").strip().lower() == "true"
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
    # Social OAuth providers (fail closed when empty; never spoof OAuth identity)
    google_client_ids: list[str] = Field(
        default_factory=lambda: [
            x.strip()
            for x in os.getenv("FITHUB_GOOGLE_CLIENT_IDS", os.getenv("FITHUB_GOOGLE_CLIENT_ID", "")).split(",")
            if x.strip()
        ]
    )
    apple_client_ids: list[str] = Field(
        default_factory=lambda: [
            x.strip()
            for x in os.getenv("FITHUB_APPLE_CLIENT_IDS", os.getenv("FITHUB_APPLE_CLIENT_ID", "")).split(",")
            if x.strip()
        ]
    )
    facebook_app_id: str = Field(default_factory=lambda: os.getenv("FITHUB_FACEBOOK_APP_ID", "").strip())
    facebook_app_secret: str = Field(default_factory=lambda: os.getenv("FITHUB_FACEBOOK_APP_SECRET", "").strip())
    instagram_app_id: str = Field(default_factory=lambda: os.getenv("FITHUB_INSTAGRAM_APP_ID", "").strip())
    instagram_app_secret: str = Field(default_factory=lambda: os.getenv("FITHUB_INSTAGRAM_APP_SECRET", "").strip())

    def model_post_init(self, __context: object) -> None:
        self.app_env = normalize_app_env(self.app_env)
        if self.app_env not in VALID_APP_ENVS:
            raise ValueError(f"Unsupported FITHUB_ENV '{self.app_env}'. Expected one of: {sorted(VALID_APP_ENVS)}")
        if self.app_env in ("staging", "production"):
            if self.allow_demo_profiles:
                raise ValueError("FITHUB_ALLOW_DEMO_PROFILES cannot be enabled in staging or production")
            if "change-me-strong-password" in self.database_url or "replace-with-" in self.database_url:
                raise ValueError("FITHUB_DATABASE_URL must not contain default/placeholder credentials in staging or production")
            secret = self.jwt_secret.strip()
            if (
                not secret
                or secret == DEV_JWT_FALLBACK
                or secret.lower().startswith(_PLACEHOLDER_PREFIXES)
                or len(secret) < 32
                or len(set(secret)) < 8
            ):
                raise ValueError(
                    "FITHUB_JWT_SECRET must be a non-default high-entropy secret (>= 32 chars) in staging/production"
                )
            for origin in self.cors_origins:
                if "*" in origin:
                    raise ValueError("Wildcard '*' CORS origins are not allowed in staging or production")
                if self.app_env == "production" and not origin.startswith("https://"):
                    raise ValueError("Production FITHUB_CORS_ORIGINS entries must use https://")

    @property
    def is_demo_allowed(self) -> bool:
        return self.allow_demo_profiles and self.app_env in ("development", "test")


@lru_cache
def get_settings() -> Settings:
    return Settings()
