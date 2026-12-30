"""Contacts. Deleting one is left to the database's foreign keys (R-10)."""

from sqlalchemy import Connection, delete, func, insert, select, update

from accountable.crm.schemas import ContactDetail, ContactImpact, ContactIn, ContactOut, ContactUpdate
from accountable.crm.services import deals as deal_service
from accountable.crm.services.common import check_links, ref, require
from accountable.crm.tables import activities, contacts, deals, organizations
from accountable.errors import NotFound

LINKS = {"organization_id": (organizations, "Organization")}


def _select():
    return (
        select(contacts, organizations.c.name.label("organization_name"))
        .select_from(contacts.outerjoin(organizations, contacts.c.organization_id == organizations.c.id))
        .order_by(func.lower(contacts.c.name), contacts.c.id)
    )


def _to_out(row) -> ContactOut:
    return ContactOut(
        id=row.id,
        name=row.name,
        email=row.email,
        phone=row.phone,
        job_title=row.job_title,
        status=row.status,
        organization=ref(row.organization_id, row.organization_name),
        created_at=row.created_at,
        updated_at=row.updated_at,
    )


def list_contacts(conn: Connection, *where) -> list[ContactOut]:
    return [_to_out(row) for row in conn.execute(_select().where(*where))]


def _get(conn: Connection, contact_id: int) -> ContactOut:
    found = list_contacts(conn, contacts.c.id == contact_id)
    if not found:
        raise NotFound("Contact", contact_id)
    return found[0]


def get_contact(conn: Connection, contact_id: int) -> ContactDetail:
    """The contact and the deals where they are the main contact."""
    contact = _get(conn, contact_id)
    return ContactDetail(**dict(contact), deals=deal_service.list_deals(conn, deals.c.main_contact_id == contact_id))


def create_contact(conn: Connection, body: ContactIn) -> ContactOut:
    data = body.model_dump()
    check_links(conn, data, LINKS)
    contact_id = conn.execute(insert(contacts).values(**data)).inserted_primary_key[0]
    return _get(conn, contact_id)


def update_contact(conn: Connection, contact_id: int, body: ContactUpdate) -> ContactOut:
    require(conn, contacts, contact_id, "Contact")
    data = body.model_dump(exclude_unset=True)
    check_links(conn, data, LINKS)
    if data:
        conn.execute(update(contacts).where(contacts.c.id == contact_id).values(**data))
    return _get(conn, contact_id)


def delete_contact(conn: Connection, contact_id: int) -> None:
    """Their activities are deleted and their deals lose their main contact, by the database (C-6)."""
    require(conn, contacts, contact_id, "Contact")
    conn.execute(delete(contacts).where(contacts.c.id == contact_id))


def contact_impact(conn: Connection, contact_id: int) -> ContactImpact:
    require(conn, contacts, contact_id, "Contact")
    activity_count = select(func.count()).select_from(activities).where(activities.c.contact_id == contact_id)
    deal_count = select(func.count()).select_from(deals).where(deals.c.main_contact_id == contact_id)
    return ContactImpact(activities=conn.scalar(activity_count), deals=conn.scalar(deal_count))
