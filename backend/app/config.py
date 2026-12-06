from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "ShelfSense API"
    secret_key: str = "shelfsense-dev-secret-change-in-production"
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 60 * 24 * 7

    mongodb_url: str = "mongodb://127.0.0.1:27017"
    mongodb_db: str = "shelfsense"

    ocr_provider: str = "local"
    ocr_space_api_key: str = ""
    openai_api_key: str = ""
    gemini_api_key: str = ""
    recipe_provider: str = "local"

    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")


@lru_cache
def get_settings() -> Settings:
    return Settings()
