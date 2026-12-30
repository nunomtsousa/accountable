import pytest
from fastapi.testclient import TestClient

from accountable.config import REAL_DATABASE, get_settings, refuse_real_database, resolve_db_path
from accountable.main import create_app


@pytest.mark.req("N-6")
def test_tests_never_point_at_the_real_database():
    path = get_settings().db_path
    assert path.resolve() != REAL_DATABASE.resolve()
    assert "data" not in path.parts[-2:]


@pytest.mark.req("N-6")
def test_the_real_database_is_refused(monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_DB", str(REAL_DATABASE))
    with pytest.raises(RuntimeError, match="real database"):
        refuse_real_database(get_settings().db_path)


@pytest.mark.req("N-6")
def test_a_relative_path_is_resolved_from_the_repo_root(monkeypatch, tmp_path):
    monkeypatch.chdir(tmp_path)
    assert resolve_db_path("data/accountable.db") == REAL_DATABASE
    assert resolve_db_path(None) == REAL_DATABASE


@pytest.mark.req("N-6")
def test_the_app_refuses_to_start_in_test_mode_on_the_real_database(monkeypatch):
    def snapshot():
        files = [REAL_DATABASE, *REAL_DATABASE.parent.glob("accountable.db-*")]
        return sorted((f.name, f.stat().st_mtime_ns, f.stat().st_size) for f in files if f.exists())

    monkeypatch.setenv("ACCOUNTABLE_DB", str(REAL_DATABASE))
    before = snapshot()
    with pytest.raises(RuntimeError, match="real database"):
        with TestClient(create_app()):
            pass
    assert snapshot() == before
