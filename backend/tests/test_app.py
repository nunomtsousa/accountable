import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select

from accountable.config import get_settings
from accountable.crm.tables import deals, organizations
from accountable.db import make_engine, metadata
from accountable.main import create_app


def count(table) -> int:
    engine = make_engine(get_settings().db_path)
    try:
        with engine.connect() as conn:
            return conn.scalar(select(func.count()).select_from(table))
    finally:
        engine.dispose()


def test_health(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


@pytest.mark.req("N-2")
def test_a_new_database_is_created_and_seeded_on_first_start():
    assert not get_settings().db_path.exists()
    with TestClient(create_app()):
        pass
    assert count(organizations) == 10
    assert count(deals) == 30


@pytest.mark.req("N-2")
def test_a_second_start_keeps_every_change():
    with TestClient(create_app()):
        pass
    engine = make_engine(get_settings().db_path)
    with engine.begin() as conn:
        conn.execute(deals.delete().where(deals.c.id == 1))
    engine.dispose()
    with TestClient(create_app()):
        pass
    assert count(deals) == 29


@pytest.mark.req("N-2")
def test_an_existing_empty_database_is_not_reseeded():
    engine = make_engine(get_settings().db_path)
    metadata.create_all(engine)
    engine.dispose()
    with TestClient(create_app()):
        pass
    assert count(deals) == 0


@pytest.mark.req("N-2")
def test_the_test_reset_restores_the_sample_data(client):
    assert count(deals) == 0
    assert client.post("/api/test/reset").status_code == 204
    assert count(deals) == 30


@pytest.mark.req("N-2")
def test_the_test_reset_exists_only_in_test_mode(engine, monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_ENV", "")
    with TestClient(create_app()) as other:
        assert other.post("/api/test/reset").status_code == 404
    assert count(deals) == 0


def test_the_fixed_date_is_honoured(client, today):
    from accountable import clock

    assert clock.today() == today
    assert clock.now().date() == today
