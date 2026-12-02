import pytest
from pathlib import Path
from pydantic import ValidationError
from app.core.config import Settings


VALID_SECRET = "prod-super-secure-secret-key-at-least-32-chars"


def test_production_env_precedence_and_neon_ssl_normalization():
    s = Settings(
        _env_file=None,
        ENVIRONMENT="production",
        SECRET_KEY=VALID_SECRET,
        DATABASE_URL="postgres://user:pass@ep-cool-host.us-east-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require",
    )
    assert s.DATABASE_URL.startswith("postgresql+psycopg2://user:pass@ep-cool-host.us-east-2.aws.neon.tech/neondb")
    assert "sslmode=require" in s.DATABASE_URL
    assert "channel_binding=require" in s.DATABASE_URL


def test_production_postgresql_scheme_normalization():
    s = Settings(
        _env_file=None,
        ENVIRONMENT="production",
        SECRET_KEY=VALID_SECRET,
        DATABASE_URL="postgresql://user:pass@db.neon.tech/terrain?sslmode=require",
    )
    assert s.DATABASE_URL == "postgresql+psycopg2://user:pass@db.neon.tech/terrain?sslmode=require"


@pytest.mark.parametrize(
    "bad_url",
    [
        "",
        "postgresql+psycopg2://postgres:pass@localhost:5432/survey_management",
        "postgresql://postgres:pass@127.0.0.1:5432/survey_management",
        "postgresql://postgres:pass@[::1]:5432/survey_management",
    ],
)
def test_production_rejects_missing_or_localhost_database_url(bad_url: str):
    with pytest.raises(ValidationError) as exc:
        Settings(
            _env_file=None,
            ENVIRONMENT="production",
            SECRET_KEY=VALID_SECRET,
            DATABASE_URL=bad_url,
        )
    assert "non-localhost DATABASE_URL" in str(exc.value)


def test_production_rejects_default_secret_key():
    with pytest.raises(ValidationError):
        Settings(
            _env_file=None,
            ENVIRONMENT="production",
            SECRET_KEY="c0a8f8d94e2b1748291047586a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b",
            DATABASE_URL="postgresql://user:pass@db.neon.tech/terrain?sslmode=require",
        )


def test_alembic_env_uses_settings_database_url_directly():
    env_py = Path(__file__).resolve().parents[1] / "alembic" / "env.py"
    src = env_py.read_text(encoding="utf-8")
    assert "settings.DATABASE_URL" in src
    assert "create_engine(" in src
    assert "engine_from_config" not in src
