from fastapi import APIRouter

from accountable.crm.schemas import (
    OrganizationDetail,
    OrganizationImpact,
    OrganizationIn,
    OrganizationOut,
    OrganizationUpdate,
)
from accountable.crm.services import organizations as service
from accountable.db import Conn

router = APIRouter(prefix="/organizations", tags=["organizations"])


@router.get("")
def list_organizations(conn: Conn) -> list[OrganizationOut]:
    return service.list_organizations(conn)


@router.post("", status_code=201)
def create_organization(body: OrganizationIn, conn: Conn) -> OrganizationOut:
    return service.create_organization(conn, body)


@router.get("/{organization_id}")
def get_organization(organization_id: int, conn: Conn) -> OrganizationDetail:
    return service.get_organization(conn, organization_id)


@router.patch("/{organization_id}")
def update_organization(organization_id: int, body: OrganizationUpdate, conn: Conn) -> OrganizationOut:
    return service.update_organization(conn, organization_id, body)


@router.delete("/{organization_id}", status_code=204)
def delete_organization(organization_id: int, conn: Conn) -> None:
    service.delete_organization(conn, organization_id)


@router.get("/{organization_id}/impact")
def organization_impact(organization_id: int, conn: Conn) -> OrganizationImpact:
    return service.organization_impact(conn, organization_id)
