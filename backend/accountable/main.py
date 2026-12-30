"""The app factory. `uvicorn accountable.main:app` serves it."""

from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI

from accountable import errors, seed, testing
from accountable.config import get_settings, refuse_real_database
from accountable.crm import tables  # noqa: F401  (registers the CRM tables on the shared metadata)
from accountable.crm.routers import activities, contacts, dashboard, deals, meta, organizations
from accountable.db import create_if_new, make_engine

health = APIRouter(prefix="/api", tags=["meta"])


@health.get("/health")
def get_health() -> dict[str, str]:
    return {"status": "ok"}


def create_app() -> FastAPI:
    settings = get_settings()
    engine = make_engine(settings.db_path)

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        if settings.is_test:
            refuse_real_database(settings.db_path)
        if create_if_new(engine):
            seed.populate_sample_data(engine)
        yield
        engine.dispose()

    app = FastAPI(title="Accountable", lifespan=lifespan)
    app.state.engine = engine
    errors.install(app)
    app.include_router(health)
    for module in (meta, organizations, contacts, deals, activities, dashboard):
        app.include_router(module.router, prefix="/api")
    if settings.is_test:
        app.include_router(testing.router)
    return app


app = create_app()
