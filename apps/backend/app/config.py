from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Read from the environment first, then from .env."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    environment: Literal["development", "test", "production"] = "development"
    database_url: str
    ai_base_url: str = "http://localhost:11434/v1"
    ai_model: str = "qwen3:4b"
    ai_api_key: str = "ollama"
    rate_limit_enabled: bool = True


settings = Settings()
