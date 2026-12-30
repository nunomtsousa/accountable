"""Every test runs on a database file of its own and a fixed date, never on data/accountable.db."""

import os
import tempfile
from datetime import date
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

# Set before anything imports the app, so even the module-level `app` never points at real data.
_SESSION_DIR = Path(tempfile.mkdtemp(prefix="accountable-pytest-"))
os.environ["ACCOUNTABLE_DB"] = str(_SESSION_DIR / "session.db")
os.environ["ACCOUNTABLE_TODAY"] = "2026-12-29"
os.environ["ACCOUNTABLE_ENV"] = "test"

from accountable.config import get_settings, refuse_real_database  # noqa: E402
from accountable.db import make_engine, metadata  # noqa: E402
from accountable.main import create_app  # noqa: E402

TODAY = date(2026, 12, 29)


def pytest_sessionstart(session):
    refuse_real_database(get_settings().db_path)


@pytest.fixture(autouse=True)
def test_environment(tmp_path, monkeypatch):
    """A fresh database path and the fixed clock for each test."""
    monkeypatch.setenv("ACCOUNTABLE_DB", str(tmp_path / "test.db"))
    monkeypatch.setenv("ACCOUNTABLE_TODAY", TODAY.isoformat())
    monkeypatch.setenv("ACCOUNTABLE_ENV", "test")
    refuse_real_database(get_settings().db_path)


@pytest.fixture
def today() -> date:
    return TODAY


@pytest.fixture
def engine():
    """An engine on this test's database, with the tables and no rows."""
    engine = make_engine(get_settings().db_path)
    metadata.create_all(engine)
    yield engine
    engine.dispose()


@pytest.fixture
def conn(engine):
    """A connection in a transaction that is rolled back at the end of the test."""
    with engine.connect() as connection:
        yield connection
        connection.rollback()


@pytest.fixture
def client(engine):
    """The API on an empty database."""
    with TestClient(create_app()) as test_client:
        yield test_client


@pytest.fixture
def seeded_client(tmp_path):
    """The API on a new database, which the app fills with the sample data on start."""
    with TestClient(create_app()) as test_client:
        yield test_client


@pytest.fixture
def seeded_engine(engine):
    """The same tables, filled with the sample data for the fixed date."""
    from accountable import seed

    seed.reset(engine)
    return engine


def rows(conn, statement):
    return [dict(row._mapping) for row in conn.execute(statement)]


def created(response) -> dict:
    """The body of a 201 reply, failing with the server's reason otherwise."""
    assert response.status_code == 201, response.text
    return response.json()


def ok(response) -> dict | list:
    assert response.status_code == 200, response.text
    return response.json()


def field_error(response, field: str) -> str:
    """The message a 422 reply gives for one body field, as the forms read it."""
    assert response.status_code == 422, response.text
    messages = {tuple(item["loc"]): item["msg"] for item in response.json()["detail"]}
    assert ("body", field) in messages, messages
    return messages[("body", field)]
