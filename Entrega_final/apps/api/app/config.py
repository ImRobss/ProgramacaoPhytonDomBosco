import secrets
from functools import lru_cache
from pathlib import Path
from typing import Annotated

from pydantic import Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

ENV_FILE = Path(__file__).resolve().parent.parent / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ENV_FILE, env_file_encoding="utf-8", extra="ignore")

    app_name: str = "Entrega Final API"
    database_url: str = "postgresql+psycopg://postgres:postgres@localhost:5432/entrega_final"
    cors_origins: Annotated[list[str], NoDecode] = ["http://localhost:3000"]
    # Sem usuário e senha, ninguém entra no /admin
    admin_usuario: str = ""
    admin_senha: SecretStr = SecretStr("")
    # Assina o cookie de login. Sem ela, cada reinício da API gera outra e derruba os logins
    admin_secret_key: SecretStr = Field(
        default_factory=lambda: SecretStr(secrets.token_urlsafe(32))
    )

    # O Vercel Cron manda "Authorization: Bearer <CRON_SECRET>". Sem ela, a coleta pela API fica
    # desligada
    cron_secret: SecretStr = SecretStr("")

    @field_validator("cors_origins", mode="before")
    @classmethod
    def split_origins(cls, value: str | list[str]) -> list[str]:
        if isinstance(value, str):
            return [origin.strip() for origin in value.split(",") if origin.strip()]
        return value


@lru_cache
def get_settings() -> Settings:
    return Settings()
