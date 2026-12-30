import sys
from collections import Counter
from datetime import date, timedelta

import pytest
from sqlalchemy import func, select, text

from accountable import clock, seed
from accountable.config import get_settings
from accountable.crm import sample_data
from accountable.crm.rules import follow_up_state, furthest_step, is_late
from accountable.crm.tables import activities, contacts, deal_stage_events, deals, organizations
from accountable.db import make_engine
from tests.conftest import rows

pytestmark = pytest.mark.req("N-2")

DAYS = [date(2026, 12, 29), date(2027, 1, 1), date(2027, 3, 31), date(2028, 2, 29), date(2027, 7, 1)]


def month_index(day: date) -> int:
    return day.year * 12 + day.month - 1


def test_the_organizations(seeded_engine):
    with seeded_engine.connect() as conn:
        orgs = rows(conn, select(organizations))
    assert len(orgs) == 10
    assert len({o["industry"] for o in orgs}) == 10
    assert all(o["website"] for o in orgs)
    assert 2 <= sum(1 for o in orgs if o["notes"]) <= 4


def test_the_contacts(seeded_engine):
    with seeded_engine.connect() as conn:
        people = rows(conn, select(contacts))
    assert len(people) == 25
    assert Counter(p["status"] for p in people) == {"lead": 9, "qualified": 8, "customer": 8}
    assert sum(1 for p in people if p["organization_id"] is None) == 3


def test_the_deals_by_stage_with_mostly_ordinary_values(seeded_engine):
    with seeded_engine.connect() as conn:
        all_deals = rows(conn, select(deals))
    assert Counter(d["stage"] for d in all_deals) == {
        "new": 4, "qualified": 4, "proposal": 4, "negotiation": 3, "won": 11, "lost": 4,
    }
    ordinary = [d for d in all_deals if 10_000 <= d["value"] <= 100_000]
    assert len(ordinary) >= 24
    assert len(ordinary) < len(all_deals)  # a couple fall outside the range
    assert all(d["probability"] in (0, 100) for d in all_deals if d["stage"] in ("won", "lost"))


@pytest.mark.parametrize("today", DAYS)
def test_wins_in_each_of_the_last_six_months_and_some_older(engine, monkeypatch, today):
    monkeypatch.setenv("ACCOUNTABLE_TODAY", today.isoformat())
    seed.reset(engine)
    with engine.connect() as conn:
        won = [d["close_date"] for d in rows(conn, select(deals).where(deals.c.stage == "won"))]
    months_back = Counter(month_index(today) - month_index(day) for day in won)
    assert all(months_back[m] >= 1 for m in range(6)), months_back
    assert sum(months_back[m] for m in range(6)) == 8
    assert sum(1 for m in months_back if 7 <= m <= 11) == 3
    assert all(day <= today for day in won)


@pytest.mark.parametrize("today", DAYS)
def test_three_late_deals_and_the_rest_close_ahead(engine, monkeypatch, today):
    monkeypatch.setenv("ACCOUNTABLE_TODAY", today.isoformat())
    seed.reset(engine)
    with engine.connect() as conn:
        open_deals = rows(conn, select(deals).where(deals.c.stage.in_(["new", "qualified", "proposal", "negotiation"])))
    late = [d for d in open_deals if is_late(d["stage"], d["close_date"], today)]
    assert len(open_deals) == 15
    assert len(late) == 3
    ahead = [d["close_date"] for d in open_deals if d not in late]
    assert all(today < day <= today + timedelta(days=120) for day in ahead)


def test_unlinked_records_and_a_lost_deal_for_each_stage_it_reached(seeded_engine):
    with seeded_engine.connect() as conn:
        all_deals = rows(conn, select(deals))
        events = rows(conn, select(deal_stage_events))
    assert sum(1 for d in all_deals if d["organization_id"] is None) == 2
    assert sum(1 for d in all_deals if d["main_contact_id"] is None) == 3

    reached = []
    for deal in all_deals:
        if deal["stage"] == "lost":
            seen = [e["to_stage"] for e in events if e["deal_id"] == deal["id"]]
            reached.append(furthest_step(seen))
    assert sorted(reached) == [0, 1, 2, 3]


def test_about_sixty_activities_of_every_type_over_the_past_three_months(seeded_engine, today):
    with seeded_engine.connect() as conn:
        acts = rows(conn, select(activities))
    assert len(acts) == 60
    user = [a for a in acts if a["source"] == "user"]
    assert {a["type"] for a in user} == {"note", "call", "email"}
    assert all(today - a["occurred_at"].date() <= timedelta(days=92) for a in user)
    assert all(a["contact_id"] or a["deal_id"] for a in acts)
    assert any(a["contact_id"] and a["deal_id"] for a in user)
    assert any(a["contact_id"] and not a["deal_id"] for a in user)
    assert any(a["deal_id"] and not a["contact_id"] for a in user)


def test_twelve_follow_ups_overdue_due_today_upcoming_and_done(seeded_engine, today):
    with seeded_engine.connect() as conn:
        acts = rows(conn, select(activities).where(activities.c.follow_up_date.is_not(None)))
    states = Counter(follow_up_state(a["follow_up_date"], a["follow_up_done"], today) for a in acts)
    assert states == {"overdue": 4, "today": 2, "upcoming": 4, "done": 2}


def test_stage_events_agree_with_each_deals_stage_and_timeline(seeded_engine):
    with seeded_engine.connect() as conn:
        all_deals = rows(conn, select(deals))
        events = rows(conn, select(deal_stage_events).order_by(deal_stage_events.c.deal_id, deal_stage_events.c.changed_at))
        moves = rows(conn, select(activities).where(activities.c.source == "stage_change"))
    for deal in all_deals:
        history = [e for e in events if e["deal_id"] == deal["id"]]
        assert history[0]["from_stage"] is None
        assert history[-1]["to_stage"] == deal["stage"]
        for earlier, later in zip(history, history[1:]):
            assert later["from_stage"] == earlier["to_stage"]
        entries = [m for m in moves if m["deal_id"] == deal["id"]]
        assert len(entries) == len(history) - 1
    assert all(m["type"] == "note" and m["description"].startswith("Moved from ") for m in moves)


def test_positions_in_each_column_have_no_gaps(seeded_engine):
    with seeded_engine.connect() as conn:
        all_deals = rows(conn, select(deals))
    for stage in {d["stage"] for d in all_deals}:
        assert sorted(d["position"] for d in all_deals if d["stage"] == stage) == list(range(sum(1 for d in all_deals if d["stage"] == stage)))


def test_nothing_is_in_the_future(seeded_engine):
    now = clock.now()
    with seeded_engine.connect() as conn:
        assert all(a["occurred_at"] <= now for a in rows(conn, select(activities)))
        assert all(e["changed_at"] <= now for e in rows(conn, select(deal_stage_events)))


def test_the_same_day_gives_the_same_data(engine, today):
    first = sample_data.build(today, clock.now())
    second = sample_data.build(today, clock.now())
    assert first == second

    def snapshot():
        with engine.connect() as conn:
            return {t.name: rows(conn, select(t).order_by(t.c.id)) for t in (organizations, contacts, deals, activities, deal_stage_events)}

    seed.reset(engine)
    one = snapshot()
    seed.reset(engine)
    assert snapshot() == one


def test_another_day_moves_every_date(today):
    later = today + timedelta(days=10)
    a = sample_data.build(today, clock.now())
    b = sample_data.build(later, clock.now() + timedelta(days=10))
    assert a.deals[0]["close_date"] + timedelta(days=10) == b.deals[0]["close_date"]


def test_empty_leaves_every_table_empty(seeded_engine):
    seed.reset(seeded_engine, empty=True)
    with seeded_engine.connect() as conn:
        for table in (organizations, contacts, deals, activities, deal_stage_events):
            assert conn.scalar(select(func.count()).select_from(table)) == 0


def test_the_command_resets_and_accepts_empty(engine, monkeypatch, capsys):
    monkeypatch.setattr(sys, "argv", ["seed"])
    seed.main()
    assert "sample data" in capsys.readouterr().out
    with engine.connect() as conn:
        assert conn.scalar(select(func.count()).select_from(deals)) == 30

    monkeypatch.setattr(sys, "argv", ["seed", "--empty"])
    seed.main()
    assert "empty" in capsys.readouterr().out
    with engine.connect() as conn:
        assert conn.scalar(select(func.count()).select_from(deals)) == 0


def test_a_reset_works_while_another_connection_is_open_and_reading(seeded_engine):
    other = make_engine(get_settings().db_path)
    try:
        with other.connect() as reader:
            assert reader.scalar(select(func.count()).select_from(deals)) == 30  # the read transaction stays open
            seed.reset(seeded_engine)
            seed.reset(seeded_engine, empty=True)
        with other.connect() as conn:
            assert conn.scalar(select(func.count()).select_from(deals)) == 0
    finally:
        other.dispose()


def test_a_failed_reset_changes_nothing(seeded_engine, monkeypatch):
    def explode(conn):
        raise RuntimeError("boom")

    monkeypatch.setattr(sample_data, "populate", explode)
    with pytest.raises(RuntimeError):
        seed.reset(seeded_engine)
    with seeded_engine.connect() as conn:
        assert conn.scalar(select(func.count()).select_from(deals)) == 30
        assert conn.execute(text("select 1")).scalar() == 1
