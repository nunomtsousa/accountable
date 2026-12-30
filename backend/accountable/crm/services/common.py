"""Small pieces the CRM services share."""

from collections.abc import Mapping

from sqlalchemy import Column, Connection, Row, Table, case, select

from accountable.crm.rules import STAGE_KEYS
from accountable.crm.schemas import Ref
from accountable.errors import Invalid, NotFound


def stage_order(column: Column):
    """Sorts stages in pipeline order rather than by name."""
    return case({key: index for index, key in enumerate(STAGE_KEYS)}, value=column)


def ref(id: int | None, name: str | None) -> Ref | None:
    return None if id is None else Ref(id=id, name=name)


def require(conn: Connection, table: Table, id: int, kind: str) -> Row:
    row = conn.execute(select(table).where(table.c.id == id)).first()
    if row is None:
        raise NotFound(kind, id)
    return row


def check_links(conn: Connection, data: Mapping, links: Mapping[str, tuple[Table, str]]) -> None:
    """Each link that is set must point at a record that exists, or the field gets a 422."""
    for field, (table, kind) in links.items():
        value = data.get(field)
        if value is not None and conn.scalar(select(table.c.id).where(table.c.id == value)) is None:
            raise Invalid(field, f"{kind} not found")
