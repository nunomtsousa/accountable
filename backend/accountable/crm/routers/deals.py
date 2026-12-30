from fastapi import APIRouter

from accountable.crm.schemas import ActivityOut, DealImpact, DealIn, DealMove, DealOut, DealUpdate
from accountable.crm.services import activities, deals as service
from accountable.db import Conn

router = APIRouter(prefix="/deals", tags=["deals"])


@router.get("")
def list_deals(conn: Conn) -> list[DealOut]:
    return service.list_deals(conn)


@router.post("", status_code=201)
def create_deal(body: DealIn, conn: Conn) -> DealOut:
    return service.create_deal(conn, body)


@router.get("/{deal_id}")
def get_deal(deal_id: int, conn: Conn) -> DealOut:
    return service.get_deal(conn, deal_id)


@router.patch("/{deal_id}")
def update_deal(deal_id: int, body: DealUpdate, conn: Conn) -> DealOut:
    return service.update_deal(conn, deal_id, body)


@router.delete("/{deal_id}", status_code=204)
def delete_deal(deal_id: int, conn: Conn) -> None:
    service.delete_deal(conn, deal_id)


@router.get("/{deal_id}/impact")
def deal_impact(deal_id: int, conn: Conn) -> DealImpact:
    return service.deal_impact(conn, deal_id)


@router.get("/{deal_id}/timeline")
def deal_timeline(deal_id: int, conn: Conn) -> list[ActivityOut]:
    return activities.deal_timeline(conn, deal_id)


@router.post("/{deal_id}/move")
def move_deal(deal_id: int, body: DealMove, conn: Conn) -> list[DealOut]:
    """Drop the card at `index` in the `stage` column. Returns every deal whose stage or position changed."""
    return service.move_deal(conn, deal_id, body)
