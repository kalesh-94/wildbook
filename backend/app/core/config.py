"""Centralised application configuration.

All settings are loaded from environment variables (or a local ``.env`` file)
via pydantic-settings. We deliberately provide *no* production secrets as
defaults — only safe local-development placeholders — so that a misconfigured
deployment fails loudly instead of silently running with a known secret.
"""
from functools import lru_cache
from typing import List

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # ---- App ----
    app_name: str = "Echoes of the Wild API"
    environment: str = "development"
    debug: bool = True

    # ---- Database ----
    database_url: str = "postgresql+psycopg2://postgres:postgres@localhost:5432/wildbook"

    # ---- CORS ----
    cors_origins: str = "http://localhost:5173,http://localhost:5174,http://127.0.0.1:5173"

    # ---- JWT ----
    jwt_secret_key: str = "dev-only-insecure-secret-change-me"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 30
    refresh_token_expire_days: int = 7

    # ---- First admin (used by scripts/seed.py only) ----
    first_admin_username: str = "admin"
    first_admin_email: str = "admin@echoesofthewild.com"
    first_admin_password: str = "admin123"

    # ---- Razorpay ----
    razorpay_key_id: str = "rzp_test_replace_me"
    razorpay_key_secret: str = "replace_me"
    razorpay_webhook_secret: str = "replace_me"

    # ---- Storage ----
    storage_backend: str = "local"          # local | s3
    upload_dir: str = "static/uploads"
    public_base_url: str = "http://127.0.0.1:8000"
    s3_bucket: str = ""
    s3_region: str = ""
    s3_endpoint_url: str = ""
    s3_access_key_id: str = ""
    s3_secret_access_key: str = ""
    s3_public_url_base: str = ""

    # ---- Email ----
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    smtp_from: str = "TentNo9 <no-reply@tentno09.com>"
    smtp_tls: bool = True
    # Where contact-form notifications are sent. Falls back to first_admin_email if blank.
    contact_notify_email: str = ""

    # ---- Rate limiting ----
    rate_limit_default: str = "200/minute"

    # ---- Reverse proxy ----
    # Comma-separated IPs of trusted reverse proxies (e.g. nginx on the same
    # host). X-Forwarded-For is honoured ONLY when the direct peer is one of
    # these, so a directly-exposed app can't be tricked by a spoofed header.
    trusted_proxy_ips: str = "127.0.0.1,::1"

    # ---- Customer auth ----
    # Base URL of the frontend, used to build password-reset links.
    frontend_url: str = "http://localhost:5173"
    # Google OAuth web client id (verifies Google ID tokens). Blank = Google login disabled.
    google_client_id: str = ""

    # ---- Shiprocket (delivery / courier) ----
    # Feature flag: stays False until credentials are set and tested, so the app
    # is safe to deploy with the whole integration dormant (no behaviour change).
    shiprocket_enabled: bool = False
    shiprocket_email: str = ""               # API user email (Shiprocket -> Settings -> API)
    shiprocket_password: str = ""            # API user password
    shiprocket_base_url: str = "https://apiv2.shiprocket.in/v1/external"
    shiprocket_pickup_location: str = ""     # nickname of the pickup address in Shiprocket
    shiprocket_channel_id: str = ""          # optional channel id
    # Shared secret to verify incoming Shiprocket status webhooks.
    shiprocket_webhook_token: str = ""
    # Default parcel weight/dimensions, used when the book has none set.
    package_weight_kg: float = 1.5
    package_length_cm: float = 30.0
    package_breadth_cm: float = 24.0
    package_height_cm: float = 4.0

    # ---- Shipping fee ----
    # Flat fallback delivery fee (INR), used ONLY if the live courier-rate lookup
    # fails or Shiprocket is disabled at checkout — so a customer is never blocked.
    shipping_fallback_fee: int = 120

    @property
    def is_production(self) -> bool:
        return self.environment.lower() == "production"

    @property
    def cors_origins_list(self) -> List[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def trusted_proxy_ips_list(self) -> List[str]:
        return [ip.strip() for ip in self.trusted_proxy_ips.split(",") if ip.strip()]

    @field_validator("jwt_secret_key")
    @classmethod
    def _warn_on_default_secret(cls, v: str) -> str:
        # We can't access `environment` here cleanly, so the hard check lives
        # in main.py startup. This just blocks the most obvious empty value.
        if not v:
            raise ValueError("JWT_SECRET_KEY must not be empty")
        return v


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
