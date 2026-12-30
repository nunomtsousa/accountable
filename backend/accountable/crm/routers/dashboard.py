from typing import Annotated, Literal

from fastapi import APIRouter, Query
from pydantic import BeforeValidator

from accountable.crm.schemas import Dashboard
from accountable.crm.services import dashboard as service
from accountable.db import Conn

router = APIRouter(tags=["dashboard"])


def _as_int(value):
    # A query string arrives as text, and a Literal of numbers doesn't convert it by itself.
    try:
        return int(value)
    except (TypeError, ValueError):
        return value


Months = Annotated[
    Literal[3, 6, 12], BeforeValidator(_as_int), Query(description="The range: this month and the ones before it.")
]


@router.get("/dashboard")
def get_dashboard(conn: Conn, months: Months = 6) -> Dashboard:
    return service.dashboard(conn, months)
