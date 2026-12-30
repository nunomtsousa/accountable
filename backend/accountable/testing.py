"""Test-only endpoints. They are mounted only when ACCOUNTABLE_ENV=test."""

from fastapi import APIRouter, Request

from accountable import seed

router = APIRouter(prefix="/api/test", tags=["test"], include_in_schema=False)


@router.post("/reset", status_code=204)
def reset(request: Request) -> None:
    """Restore the sample data."""
    seed.reset(request.app.state.engine)
