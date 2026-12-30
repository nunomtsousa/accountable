from fastapi import APIRouter

from accountable.crm.schemas import ActivityIn, ActivityOut, ActivityUpdate
from accountable.crm.services import activities as service
from accountable.db import Conn

router = APIRouter(prefix="/activities", tags=["activities"])


@router.post("", status_code=201)
def create_activity(body: ActivityIn, conn: Conn) -> ActivityOut:
    return service.create_activity(conn, body)


@router.patch("/{activity_id}")
def update_activity(activity_id: int, body: ActivityUpdate, conn: Conn) -> ActivityOut:
    return service.update_activity(conn, activity_id, body)


@router.delete("/{activity_id}", status_code=204)
def delete_activity(activity_id: int, conn: Conn) -> None:
    service.delete_activity(conn, activity_id)
