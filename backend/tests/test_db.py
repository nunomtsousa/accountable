"""The database itself enforces the delete rules and the allowed values (R-10), so these tests use
the tables directly, with no service in between."""

from datetime import date

import pytest
from sqlalchemy import delete, insert, select
from sqlalchemy.exc import IntegrityError

from accountable.crm.tables import activities, contacts, deal_stage_events, deals, organizations
from tests.conftest import rows


@pytest.fixture
def linked(engine):
    """One organization, two contacts, two deals, their activities and stage events."""
    with engine.begin() as conn:
        conn.execute(insert(organizations), [{"id": 1, "name": "Harbor & Pine"}, {"id": 2, "name": "Larkspur"}])
        conn.execute(
            insert(contacts),
            [
                {"id": 1, "name": "Maria Santos", "organization_id": 1},
                {"id": 2, "name": "Daniel Okafor", "organization_id": 1},
                {"id": 3, "name": "Priya Raman", "organization_id": 2},
            ],
        )
        conn.execute(
            insert(deals),
            [
                {"id": 1, "name": "Fleet refit", "organization_id": 1, "main_contact_id": 1, "stage": "proposal"},
                {"id": 2, "name": "Route licence", "organization_id": 1, "main_contact_id": 2, "stage": "new"},
                {"id": 3, "name": "Migration", "organization_id": 2, "main_contact_id": 1, "stage": "new"},
            ],
        )
        # contact, deal, source for activities 1 to 6
        links = [(1, None, "user"), (1, 1, "user"), (None, 1, "user"), (None, 1, "stage_change"), (2, None, "user"), (None, 3, "user")]
        conn.execute(
            insert(activities),
            [
                {"id": number, "description": f"Activity {number}", "contact_id": contact, "deal_id": deal, "source": source}
                for number, (contact, deal, source) in enumerate(links, start=1)
            ],
        )
        conn.execute(
            insert(deal_stage_events),
            [
                {"deal_id": 1, "from_stage": None, "to_stage": "new"},
                {"deal_id": 1, "from_stage": "new", "to_stage": "proposal"},
                {"deal_id": 2, "from_stage": None, "to_stage": "new"},
            ],
        )
    return engine


@pytest.mark.req("R-10")
def test_foreign_keys_are_enforced(engine):
    with pytest.raises(IntegrityError):
        with engine.begin() as conn:
            conn.execute(insert(contacts).values(name="Nobody", organization_id=999))
    with pytest.raises(IntegrityError):
        with engine.begin() as conn:
            conn.execute(insert(activities).values(description="Lost note", deal_id=999))


@pytest.mark.req("R-10", "O-4")
def test_deleting_an_organization_leaves_its_contacts_and_deals_with_none(linked):
    with linked.begin() as conn:
        conn.execute(delete(organizations).where(organizations.c.id == 1))
    with linked.connect() as conn:
        people = {c["id"]: c["organization_id"] for c in rows(conn, select(contacts))}
        all_deals = {d["id"]: d["organization_id"] for d in rows(conn, select(deals))}
    assert people == {1: None, 2: None, 3: 2}
    assert all_deals == {1: None, 2: None, 3: 2}


@pytest.mark.req("R-10", "C-6")
def test_deleting_a_contact_deletes_their_activities_and_clears_main_contact(linked):
    with linked.begin() as conn:
        conn.execute(delete(contacts).where(contacts.c.id == 1))
    with linked.connect() as conn:
        assert sorted(a["id"] for a in rows(conn, select(activities))) == [3, 4, 5, 6]
        assert {d["id"]: d["main_contact_id"] for d in rows(conn, select(deals))} == {1: None, 2: 2, 3: None}


@pytest.mark.req("R-10", "DL-6")
def test_deleting_a_deal_deletes_its_activities_and_stage_events(linked):
    with linked.begin() as conn:
        conn.execute(delete(deals).where(deals.c.id == 1))
    with linked.connect() as conn:
        assert sorted(a["id"] for a in rows(conn, select(activities))) == [1, 5, 6]
        assert [e["deal_id"] for e in rows(conn, select(deal_stage_events))] == [2]
        assert sorted(c["id"] for c in rows(conn, select(contacts))) == [1, 2, 3]


BAD_ROWS = [
    ("a bad stage", deals, {"name": "Deal", "stage": "pending"}),
    ("a bad status", contacts, {"name": "Someone", "status": "vip"}),
    ("a bad activity type", activities, {"description": "Lunch", "type": "meeting", "contact_id": 1}),
    ("a bad activity source", activities, {"description": "Lunch", "source": "import", "contact_id": 1}),
    ("probability 101", deals, {"name": "Deal", "probability": 101}),
    ("a negative probability", deals, {"name": "Deal", "probability": -1}),
    ("a negative value", deals, {"name": "Deal", "value": -1}),
    ("an activity with no contact and no deal", activities, {"description": "Floating"}),
    ("a deal with no name", deals, {"name": None}),
    ("a stage event with a bad stage", deal_stage_events, {"deal_id": 1, "to_stage": "pending"}),
]


@pytest.mark.req("R-10")
@pytest.mark.parametrize("table, values", [(t, v) for _, t, v in BAD_ROWS], ids=[name for name, _, _ in BAD_ROWS])
def test_checks_reject_values_outside_the_rules(engine, table, values):
    with engine.begin() as conn:
        conn.execute(insert(contacts).values(id=1, name="Maria Santos"))
        conn.execute(insert(deals).values(id=1, name="Fleet refit", close_date=date(2026, 12, 1)))
    with pytest.raises(IntegrityError):
        with engine.begin() as conn:
            conn.execute(insert(table).values(**values))
