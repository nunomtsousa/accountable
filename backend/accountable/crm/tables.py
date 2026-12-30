"""The five tables (spec 3.3). Delete rules are enforced by the database (R-10)."""

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    Date,
    ForeignKey,
    Index,
    Integer,
    String,
    Table,
    Text,
    text,
)

from accountable import clock
from accountable.crm.rules import ACTIVITY_SOURCES, ACTIVITY_TYPES, STAGE_KEYS, STATUSES
from accountable.db import UTCDateTime, metadata


def _in(column: str, values: tuple[str, ...]) -> str:
    return f"{column} IN ({', '.join(repr(v) for v in values)})"


def _timestamps() -> list[Column]:
    return [
        Column("created_at", UTCDateTime, nullable=False, default=clock.now),
        Column("updated_at", UTCDateTime, nullable=False, default=clock.now, onupdate=clock.now),
    ]


organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("website", String),
    Column("industry", String),
    Column("notes", Text),
    *_timestamps(),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("email", String),
    Column("phone", String),
    Column("job_title", String),
    Column("organization_id", ForeignKey("organizations.id", ondelete="SET NULL"), index=True),
    Column("status", String, nullable=False, default="lead", server_default="lead"),
    *_timestamps(),
    CheckConstraint(_in("status", STATUSES), name="status"),
)

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("organization_id", ForeignKey("organizations.id", ondelete="SET NULL"), index=True),
    Column("main_contact_id", ForeignKey("contacts.id", ondelete="SET NULL"), index=True),
    Column("stage", String, nullable=False, default="new", server_default="new"),
    Column("value", Integer, nullable=False, default=0, server_default="0"),
    Column("probability", Integer, nullable=False, default=10, server_default="10"),
    Column("close_date", Date),
    Column("position", Integer, nullable=False, default=0, server_default="0"),
    *_timestamps(),
    CheckConstraint(_in("stage", STAGE_KEYS), name="stage"),
    CheckConstraint("value >= 0", name="value"),
    CheckConstraint("probability BETWEEN 0 AND 100", name="probability"),
    Index("ix_deals_stage_position", "stage", "position"),
)

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("type", String, nullable=False, default="note", server_default="note"),
    Column("description", Text, nullable=False, default="", server_default=""),
    Column("occurred_at", UTCDateTime, nullable=False, default=clock.now),
    Column("contact_id", ForeignKey("contacts.id", ondelete="CASCADE"), index=True),
    Column("deal_id", ForeignKey("deals.id", ondelete="CASCADE"), index=True),
    Column("follow_up_date", Date),
    Column("follow_up_done", Boolean, nullable=False, default=False, server_default=text("0")),
    Column("source", String, nullable=False, default="user", server_default="user"),
    *_timestamps(),
    CheckConstraint(_in("type", ACTIVITY_TYPES), name="type"),
    CheckConstraint(_in("source", ACTIVITY_SOURCES), name="source"),
    CheckConstraint("contact_id IS NOT NULL OR deal_id IS NOT NULL", name="has_link"),
)

deal_stage_events = Table(
    "deal_stage_events",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("deal_id", ForeignKey("deals.id", ondelete="CASCADE"), nullable=False, index=True),
    Column("from_stage", String),
    Column("to_stage", String, nullable=False),
    Column("changed_at", UTCDateTime, nullable=False, default=clock.now),
    *_timestamps(),
    CheckConstraint("from_stage IS NULL OR " + _in("from_stage", STAGE_KEYS), name="from_stage"),
    CheckConstraint(_in("to_stage", STAGE_KEYS), name="to_stage"),
)
