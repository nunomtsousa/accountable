"""Deals, including what a stage change does (R-3, R-4) and moving a card (R-11)."""

from datetime import datetime

from sqlalchemy import Connection, bindparam, delete, func, insert, select, update

from accountable import clock
from accountable.crm import rules
from accountable.crm.schemas import DealImpact, DealIn, DealMove, DealOut, DealUpdate
from accountable.crm.services.common import check_links, ref, require, stage_order
from accountable.crm.tables import activities, contacts, deal_stage_events, deals, organizations
from accountable.errors import Invalid, NotFound

LINKS = {"organization_id": (organizations, "Organization"), "main_contact_id": (contacts, "Contact")}


def _select():
    return (
        select(deals, organizations.c.name.label("organization_name"), contacts.c.name.label("main_contact_name"))
        .select_from(
            deals.outerjoin(organizations, deals.c.organization_id == organizations.c.id).outerjoin(
                contacts, deals.c.main_contact_id == contacts.c.id
            )
        )
        .order_by(stage_order(deals.c.stage), deals.c.position, deals.c.id)
    )


def to_out(row, today) -> DealOut:
    return DealOut(
        id=row.id,
        name=row.name,
        organization=ref(row.organization_id, row.organization_name),
        main_contact=ref(row.main_contact_id, row.main_contact_name),
        stage=row.stage,
        value=row.value,
        probability=row.probability,
        expected_revenue=rules.expected_revenue([(row.value, row.probability)]),
        close_date=row.close_date,
        position=row.position,
        is_late=rules.is_late(row.stage, row.close_date, today),
        days_late=rules.days_late(row.stage, row.close_date, today),
        created_at=row.created_at,
        updated_at=row.updated_at,
    )


def list_deals(conn: Connection, *where) -> list[DealOut]:
    """Deals in pipeline order, top of each column first."""
    today = clock.today()
    return [to_out(row, today) for row in conn.execute(_select().where(*where))]


def get_deal(conn: Connection, deal_id: int) -> DealOut:
    found = list_deals(conn, deals.c.id == deal_id)
    if not found:
        raise NotFound("Deal", deal_id)
    return found[0]


def create_deal(conn: Connection, body: DealIn) -> DealOut:
    """R-4: the stage's probability unless one is given, today as the close date for Won or Lost,
    the top of the column, and a first stage event. No timeline entry."""
    data = body.model_dump()
    check_links(conn, data, LINKS)
    _apply_stage_defaults(data)
    deal_id = conn.execute(insert(deals).values(**data, position=0)).inserted_primary_key[0]
    _place(conn, data["stage"], deal_id, 0)
    _record_event(conn, deal_id, None, data["stage"], clock.now())
    return get_deal(conn, deal_id)


def update_deal(conn: Connection, deal_id: int, body: DealUpdate) -> DealOut:
    """Only the fields sent change. A new stage follows R-3; the same stage is no change at all."""
    deal = require(conn, deals, deal_id, "Deal")
    data = body.model_dump(exclude_unset=True)
    check_links(conn, data, LINKS)
    moved = "stage" in data and data["stage"] != deal.stage
    if moved:
        _apply_stage_defaults(data)
    else:
        data.pop("stage", None)
    stage = data.get("stage", deal.stage)
    close_date = data.get("close_date", deal.close_date)
    if not rules.is_open(stage) and close_date is None:
        raise Invalid("close_date", "A won or lost deal needs a close date")

    if data:
        conn.execute(update(deals).where(deals.c.id == deal_id).values(**data))
    if moved:
        _place(conn, stage, deal_id, 0)
        _renumber(conn, deal.stage)
        _record_stage_change(conn, deal_id, deal.stage, stage)
    return get_deal(conn, deal_id)


def delete_deal(conn: Connection, deal_id: int) -> None:
    """The database deletes its activities and stage events (R-10); the column closes up (R-11)."""
    deal = require(conn, deals, deal_id, "Deal")
    conn.execute(delete(deals).where(deals.c.id == deal_id))
    _renumber(conn, deal.stage)


def deal_impact(conn: Connection, deal_id: int) -> DealImpact:
    require(conn, deals, deal_id, "Deal")
    count = select(func.count()).select_from(activities).where(activities.c.deal_id == deal_id)
    return DealImpact(activities=conn.scalar(count))


def move_deal(conn: Connection, deal_id: int, move: DealMove) -> list[DealOut]:
    """Puts the card at `index` in the `stage` column (clamped), closes up both columns, applies R-3
    when the stage changes, and returns every deal whose stage or position changed."""
    deal = require(conn, deals, deal_id, "Deal")
    columns = {deal.stage, move.stage}
    before = _board(conn, columns)

    moved = move.stage != deal.stage
    if moved:
        data = {"stage": move.stage}
        _apply_stage_defaults(data)
        conn.execute(update(deals).where(deals.c.id == deal_id).values(**data))
    _place(conn, move.stage, deal_id, move.index)
    if moved:
        _renumber(conn, deal.stage)
        _record_stage_change(conn, deal_id, deal.stage, move.stage)

    after = _board(conn, columns)
    changed = [id for id, place in after.items() if before.get(id) != place]
    return list_deals(conn, deals.c.id.in_(changed)) if changed else []


def _apply_stage_defaults(data: dict) -> None:
    """A deal arriving at a stage takes its default probability and, for Won or Lost, today as the
    close date, unless the same save sets them (R-3, R-4)."""
    stage = data["stage"]
    if data.get("probability") is None:
        data["probability"] = rules.default_probability(stage)
    if not rules.is_open(stage) and data.get("close_date") is None:
        data["close_date"] = clock.today()


def _board(conn: Connection, stages: set[str]) -> dict[int, tuple[str, int]]:
    query = select(deals.c.id, deals.c.stage, deals.c.position).where(deals.c.stage.in_(stages))
    return {row.id: (row.stage, row.position) for row in conn.execute(query)}


def _column(conn: Connection, stage: str, without: int | None = None) -> list[int]:
    query = select(deals.c.id).where(deals.c.stage == stage).order_by(deals.c.position, deals.c.id)
    if without is not None:
        query = query.where(deals.c.id != without)
    return list(conn.scalars(query))


def _place(conn: Connection, stage: str, deal_id: int, index: int) -> None:
    """Puts the deal at `index` in its column, clamped to the column, and numbers the column from 0."""
    ids = _column(conn, stage, without=deal_id)
    ids.insert(max(0, min(index, len(ids))), deal_id)
    _number(conn, ids)


def _renumber(conn: Connection, stage: str) -> None:
    _number(conn, _column(conn, stage))


def _number(conn: Connection, ids: list[int]) -> None:
    """Gives the deals positions 0, 1, 2... in this order (R-11), writing only the ones that change."""
    if not ids:
        return
    current = {row.id: row.position for row in conn.execute(select(deals.c.id, deals.c.position).where(deals.c.id.in_(ids)))}
    changes = [{"deal": id, "new_position": index} for index, id in enumerate(ids) if current[id] != index]
    if changes:
        statement = update(deals).where(deals.c.id == bindparam("deal")).values(position=bindparam("new_position"))
        conn.execute(statement, changes)


def _record_event(conn: Connection, deal_id: int, from_stage: str | None, to_stage: str, at: datetime) -> None:
    conn.execute(
        insert(deal_stage_events).values(deal_id=deal_id, from_stage=from_stage, to_stage=to_stage, changed_at=at)
    )


def _record_stage_change(conn: Connection, deal_id: int, from_stage: str, to_stage: str) -> None:
    """The stage event the funnel reads, and the ordinary timeline note a person may edit or delete."""
    now = clock.now()
    _record_event(conn, deal_id, from_stage, to_stage, now)
    conn.execute(
        insert(activities).values(
            type="note",
            description=f"Moved from {rules.stage_label(from_stage)} to {rules.stage_label(to_stage)}",
            occurred_at=now,
            contact_id=None,
            deal_id=deal_id,
            source="stage_change",
        )
    )
