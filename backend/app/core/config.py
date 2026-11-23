"""
CORE — app/core/config.py
──────────────────────────
LESSON: Pydantic Settings reads config from environment variables
and .env files automatically. Fail-fast at startup if required vars
are missing — never silently use wrong config in production.
"""

from typing import List

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
    )

    # Security
    secret_key: str = "dev-secret-change-in-production"
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 30

    # CORS — also used to validate the Origin header on WebSocket handshakes
    cors_origins: List[str] = ["http://localhost:3000"]

    # App
    app_name: str = "PulseBoard API"
    version: str = "1.0.0"
    debug: bool = False
    log_level: str = "INFO"
    # Interactive API docs (/docs, /redoc). Disable in hardened deployments.
    enable_docs: bool = True

    # Simulator
    simulator_interval_seconds: float = Field(default=1.0, gt=0)
    heartbeat_interval_seconds: float = Field(default=30.0, gt=0)

    # WebSocket hub
    ws_max_connections: int = Field(default=500, ge=1)
    # A client that cannot accept a frame within this time is dropped so it
    # never stalls the broadcast to everybody else.
    ws_send_timeout_seconds: float = Field(default=5.0, gt=0)


settings = Settings()
