from fastapi import APIRouter

from accountable.crm.schemas import ActivityOut, ContactDetail, ContactImpact, ContactIn, ContactOut, ContactUpdate
from accountable.crm.services import activities, contacts as service
from accountable.db import Conn

router = APIRouter(prefix="/contacts", tags=["contacts"])


@router.get("")
def list_contacts(conn: Conn) -> list[ContactOut]:
    return service.list_contacts(conn)


@router.post("", status_code=201)
def create_contact(body: ContactIn, conn: Conn) -> ContactOut:
    return service.create_contact(conn, body)


@router.get("/{contact_id}")
def get_contact(contact_id: int, conn: Conn) -> ContactDetail:
    return service.get_contact(conn, contact_id)


@router.patch("/{contact_id}")
def update_contact(contact_id: int, body: ContactUpdate, conn: Conn) -> ContactOut:
    return service.update_contact(conn, contact_id, body)


@router.delete("/{contact_id}", status_code=204)
def delete_contact(contact_id: int, conn: Conn) -> None:
    service.delete_contact(conn, contact_id)


@router.get("/{contact_id}/impact")
def contact_impact(contact_id: int, conn: Conn) -> ContactImpact:
    return service.contact_impact(conn, contact_id)


@router.get("/{contact_id}/timeline")
def contact_timeline(contact_id: int, conn: Conn) -> list[ActivityOut]:
    return activities.contact_timeline(conn, contact_id)
