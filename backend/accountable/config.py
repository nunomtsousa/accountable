"""Settings from environment variables, read when asked for so tests can change them."""

import os
from dataclasses import dataclass
from datetime import date
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
REAL_DATABASE = REPO_ROOT / "data" / "accountable.db"


@dataclass(frozen=True)
class Settings:
    db_path: Path
    today: date | None
    env: str
    api_port: int
    web_port: int

    @property
    def is_test(self) -> bool:
        return self.env == "test"


def resolve_db_path(value: str | None) -> Path:
    """A relative path is relative to the repo root, never to the working directory."""
    if not value:
        return REAL_DATABASE
    path = Path(value).expanduser()
    return path if path.is_absolute() else REPO_ROOT / path


def get_settings() -> Settings:
    today = os.environ.get("ACCOUNTABLE_TODAY")
    return Settings(
        db_path=resolve_db_path(os.environ.get("ACCOUNTABLE_DB")),
        today=date.fromisoformat(today) if today else None,
        env=os.environ.get("ACCOUNTABLE_ENV", ""),
        api_port=int(os.environ.get("API_PORT", "8000")),
        web_port=int(os.environ.get("WEB_PORT", "5173")),
    )


def is_real_database(path: Path) -> bool:
    return path.resolve() == REAL_DATABASE.resolve()


def refuse_real_database(path: Path) -> None:
    """Tests must never touch the real database file."""
    if is_real_database(path):
        raise RuntimeError(
            f"Refusing to run tests against the real database ({REAL_DATABASE}). "
            "Set ACCOUNTABLE_DB to another file."
        )
