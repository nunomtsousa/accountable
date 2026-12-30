"""Organizations. Deleting one is left to the database's foreign keys (R-10)."""

from sqlalchemy import Connection, delete, func, insert, select, update

from accountable.crm.schemas import (
    OrganizationDetail,
    OrganizationImpact,
    OrganizationIn,
    OrganizationOut,
    OrganizationUpdate,
)
from accountable.crm.services import contacts as contact_service
from accountable.crm.services import deals as deal_service
from accountable.crm.services.common import require
from accountable.crm.tables import contacts, deals, organizations
from accountable.errors import NotFound


def _count(table):
    return (
        select(func.count())
        .select_from(table)
        .where(table.c.organization_id == organizations.c.id)
        .correlate(organizations)
        .scalar_subquery()
    )


def _select():
    return select(
        organizations, _count(contacts).label("contact_count"), _count(deals).label("deal_count")
    ).order_by(func.lower(organizations.c.name), organizations.c.id)


def list_organizations(conn: Connection, *where) -> list[OrganizationOut]:
    return [OrganizationOut.model_validate(row) for row in conn.execute(_select().where(*where))]


def _get(conn: Connection, organization_id: int) -> OrganizationOut:
    found = list_organizations(conn, organizations.c.id == organization_id)
    if not found:
        raise NotFound("Organization", organization_id)
    return found[0]


def get_organization(conn: Connection, organization_id: int) -> OrganizationDetail:
    """The organization with its contacts and its deals."""
    organization = _get(conn, organization_id)
    return OrganizationDetail(
        **dict(organization),
        contacts=contact_service.list_contacts(conn, contacts.c.organization_id == organization_id),
        deals=deal_service.list_deals(conn, deals.c.organization_id == organization_id),
    )


def create_organization(conn: Connection, body: OrganizationIn) -> OrganizationOut:
    organization_id = conn.execute(insert(organizations).values(**body.model_dump())).inserted_primary_key[0]
    return _get(conn, organization_id)


def update_organization(conn: Connection, organization_id: int, body: OrganizationUpdate) -> OrganizationOut:
    require(conn, organizations, organization_id, "Organization")
    data = body.model_dump(exclude_unset=True)
    if data:
        conn.execute(update(organizations).where(organizations.c.id == organization_id).values(**data))
    return _get(conn, organization_id)


def delete_organization(conn: Connection, organization_id: int) -> None:
    """Its contacts and deals stay, with no organization, by the database (O-4)."""
    require(conn, organizations, organization_id, "Organization")
    conn.execute(delete(organizations).where(organizations.c.id == organization_id))


def organization_impact(conn: Connection, organization_id: int) -> OrganizationImpact:
    organization = _get(conn, organization_id)
    return OrganizationImpact(contacts=organization.contact_count, deals=organization.deal_count)
