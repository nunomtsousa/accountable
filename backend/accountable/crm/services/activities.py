"""Activities, follow-ups and the timelines (A-1 to A-4, C-5, DL-5)."""

from datetime import UTC, datetime

from sqlalchemy import Connection, delete, insert, or_, select, update

from accountable import clock
from accountable.crm import rules
from accountable.crm.schemas import ActivityIn, ActivityOut, ActivityUpdate
from accountable.crm.services.common import check_links, ref, require
from accountable.crm.tables import activities, contacts, deals
from accountable.errors import Invalid, NotFound

LINKS = {"contact_id": (contacts, "Contact"), "deal_id": (deals, "Deal")}
NEWEST_FIRST = (activities.c.occurred_at.desc(), activities.c.id.desc())
SOONEST_FOLLOW_UP_FIRST = (activities.c.follow_up_date, activities.c.id)


def _select():
    return select(activities, contacts.c.name.label("contact_name"), deals.c.name.label("deal_name")).select_from(
        activities.outerjoin(contacts, activities.c.contact_id == contacts.c.id).outerjoin(
            deals, activities.c.deal_id == deals.c.id
        )
    )


def _to_out(row, today) -> ActivityOut:
    follow_up = row.follow_up_date
    return ActivityOut(
        id=row.id,
        type=row.type,
        description=row.description,
        occurred_at=row.occurred_at,
        contact=ref(row.contact_id, row.contact_name),
        deal=ref(row.deal_id, row.deal_name),
        follow_up_date=follow_up,
        follow_up_done=row.follow_up_done,
        follow_up_state=rules.follow_up_state(follow_up, row.follow_up_done, today),
        follow_up_days=None if follow_up is None else (follow_up - today).days,
        source=row.source,
        created_at=row.created_at,
        updated_at=row.updated_at,
    )


def list_activities(conn: Connection, *where, order=NEWEST_FIRST, limit: int | None = None) -> list[ActivityOut]:
    today = clock.today()
    query = _select().where(*where).order_by(*order).limit(limit)
    return [_to_out(row, today) for row in conn.execute(query)]


def get_activity(conn: Connection, activity_id: int) -> ActivityOut:
    found = list_activities(conn, activities.c.id == activity_id)
    if not found:
        raise NotFound("Activity", activity_id)
    return found[0]


def deal_timeline(conn: Connection, deal_id: int) -> list[ActivityOut]:
    """The deal's activities, newest first, its stage changes included (DL-5)."""
    require(conn, deals, deal_id, "Deal")
    return list_activities(conn, activities.c.deal_id == deal_id)


def contact_timeline(conn: Connection, contact_id: int) -> list[ActivityOut]:
    """The contact's activities plus those on deals where they are the main contact, newest first (C-5).
    Each carries its deal, so the page can say which deal an entry came from."""
    require(conn, contacts, contact_id, "Contact")
    return list_activities(conn, or_(activities.c.contact_id == contact_id, deals.c.main_contact_id == contact_id))


def create_activity(conn: Connection, body: ActivityIn) -> ActivityOut:
    data = body.model_dump()
    check_links(conn, data, LINKS)
    data["occurred_at"] = _utc(data["occurred_at"]) if data["occurred_at"] else clock.now()
    _check_follow_up(data)
    activity_id = conn.execute(insert(activities).values(**data, source="user")).inserted_primary_key[0]
    return get_activity(conn, activity_id)


def update_activity(conn: Connection, activity_id: int, body: ActivityUpdate) -> ActivityOut:
    """Only the fields sent change. One link must remain, and removing the follow-up date also clears done."""
    activity = require(conn, activities, activity_id, "Activity")
    data = body.model_dump(exclude_unset=True)
    check_links(conn, data, LINKS)

    merged = {**activity._asdict(), **data}
    if merged["contact_id"] is None and merged["deal_id"] is None:
        field = "contact_id" if "contact_id" in data else "deal_id"
        raise Invalid(field, "An activity needs a contact or a deal")
    if "follow_up_date" in data and data["follow_up_date"] is None and not data.get("follow_up_done"):
        data["follow_up_done"] = False
        merged["follow_up_done"] = False
    _check_follow_up(merged)
    if "occurred_at" in data:
        data["occurred_at"] = _utc(data["occurred_at"])

    if data:
        conn.execute(update(activities).where(activities.c.id == activity_id).values(**data))
    return get_activity(conn, activity_id)


def delete_activity(conn: Connection, activity_id: int) -> None:
    """Any activity can go, stage changes too. The funnel reads stage events, so it doesn't change."""
    require(conn, activities, activity_id, "Activity")
    conn.execute(delete(activities).where(activities.c.id == activity_id))


def _check_follow_up(data: dict) -> None:
    if data["follow_up_done"] and data["follow_up_date"] is None:
        raise Invalid("follow_up_done", "Only a follow-up with a date can be marked done")


def _utc(moment: datetime) -> datetime:
    """A time sent without a zone is taken as UTC, as the API's times are."""
    return moment.replace(tzinfo=UTC) if moment.tzinfo is None else moment.astimezone(UTC)
