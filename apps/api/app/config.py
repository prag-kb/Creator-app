from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Read from the environment first, then from .env."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    environment: Literal["development", "test", "production"] = "development"
    database_url: str
    # Not "localhost": on Windows that costs Python 2 seconds for each connection.
    ai_base_url: str = "http://127.0.0.1:11434/v1"
    ai_model: str = "qwen3:4b"
    ai_api_key: str = "ollama"
    rate_limit_enabled: bool = True


settings = Settings()
