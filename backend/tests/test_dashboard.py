"""The dashboard's figures, each checked against a plain-Python calculation from the stored rows,
on several fixed days (month and year ends included), so nothing here holds only for one date."""

from contextlib import ExitStack
from datetime import date, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete, select

from accountable.config import get_settings
from accountable.crm import rules
from accountable.crm.tables import activities, deal_stage_events, deals
from accountable.db import make_engine
from accountable.main import create_app
from tests.conftest import TODAY, created, ok, rows

DAYS = [date(2026, 12, 29), date(2027, 1, 1), date(2027, 1, 31), date(2027, 3, 31), date(2027, 12, 31), date(2028, 2, 29)]


def stored():
    engine = make_engine(get_settings().db_path)
    try:
        with engine.connect() as conn:
            return rows(conn, select(deals)), rows(conn, select(deal_stage_events)), rows(conn, select(activities))
    finally:
        engine.dispose()


def month_keys(today: date, months: int) -> list[str]:
    year, month, keys = today.year, today.month, []
    for _ in range(months):
        keys.append(f"{year:04d}-{month:02d}")
        year, month = (year - 1, 12) if month == 1 else (year, month - 1)
    return keys[::-1]


def expected_dashboard(today: date, months: int) -> dict:
    """The same figures, worked out row by row from the rules."""
    all_deals, events, acts = stored()
    open_deals = [d for d in all_deals if rules.is_open(d["stage"])]
    keys = month_keys(today, months)
    won = [d for d in all_deals if d["stage"] == "won" and d["close_date"].strftime("%Y-%m") in keys]

    steps = []
    for step in rules.FUNNEL_STEPS:
        reached = []
        for deal in all_deals:
            # Open stages it was ever in, and where it is now: Won counts for deals won now.
            seen = [e["to_stage"] for e in events if e["deal_id"] == deal["id"] and rules.is_open(e["to_stage"])]
            if rules.reaches([*seen, deal["stage"]], step):
                reached.append(deal)
        value = sum(d["value"] for d in reached)
        previous = steps[-1]["value"] if steps else 0
        steps.append({"stage": step, "value": value, "count": len(reached), "share": value / previous if previous else None})
    won_all = sum(1 for d in all_deals if d["stage"] == "won")
    lost = [d for d in all_deals if d["stage"] == "lost"]

    follow_ups = {"overdue": [], "today": [], "upcoming": []}
    for act in sorted(acts, key=lambda a: (a["follow_up_date"] or date.max, a["id"])):
        state = rules.follow_up_state(act["follow_up_date"], act["follow_up_done"], today)
        if state in follow_ups:
            follow_ups[state].append(act["id"])

    return {
        "months": months,
        "kpis": {
            "open_value": sum(d["value"] for d in open_deals),
            "open_count": len(open_deals),
            "late_count": sum(1 for d in open_deals if rules.is_late(d["stage"], d["close_date"], today)),
            "expected_revenue": rules.expected_revenue((d["value"], d["probability"]) for d in open_deals),
            "revenue_won": sum(d["value"] for d in won),
            "deals_won": len(won),
        },
        "open_by_stage": [
            {
                "stage": stage,
                "value": sum(d["value"] for d in open_deals if d["stage"] == stage),
                "count": sum(1 for d in open_deals if d["stage"] == stage),
            }
            for stage in rules.OPEN_STAGE_KEYS
        ],
        "monthly": [
            {
                "month": key,
                "deals_won": sum(1 for d in won if d["close_date"].strftime("%Y-%m") == key),
                "revenue_won": sum(d["value"] for d in won if d["close_date"].strftime("%Y-%m") == key),
            }
            for key in keys
        ],
        "funnel": {
            "steps": steps,
            "win_rate": won_all / (won_all + len(lost)) if won_all + len(lost) else None,
            "won_count": won_all,
            "lost_count": len(lost),
        },
        "lost": {"count": len(lost), "value": sum(d["value"] for d in lost)},
        "follow_ups": follow_ups,
        "recent_activity": [a["id"] for a in sorted(acts, key=lambda a: (a["occurred_at"], a["id"]), reverse=True)[:10]],
    }


def shown(dashboard: dict) -> dict:
    """The reply with each activity reduced to its id, to compare with the plain calculation."""
    return {
        **dashboard,
        "follow_ups": {group: [a["id"] for a in items] for group, items in dashboard["follow_ups"].items()},
        "recent_activity": [a["id"] for a in dashboard["recent_activity"]],
    }


def get(client, months=None) -> dict:
    return ok(client.get("/api/dashboard", params={} if months is None else {"months": months}))


@pytest.fixture
def on_day(monkeypatch):
    """The API on a new database, so on the sample data generated for the given day."""
    with ExitStack() as stack:

        def start(day: date) -> TestClient:
            monkeypatch.setenv("ACCOUNTABLE_TODAY", day.isoformat())
            return stack.enter_context(TestClient(create_app()))

        yield start


@pytest.mark.req("D-1", "D-2", "D-3", "D-4", "D-5", "D-6", "D-9", "R-7", "R-8", "R-9")
@pytest.mark.parametrize("day", DAYS, ids=[d.isoformat() for d in DAYS])
def test_every_figure_matches_a_plain_calculation_from_the_rows(on_day, day):
    client = on_day(day)
    for months in (3, 6, 12):
        assert shown(get(client, months)) == expected_dashboard(day, months), months


@pytest.mark.req("D-2", "D-3", "R-8")
def test_the_sample_data_has_wins_in_every_range(seeded_client, today):
    for months, deals_won in ((3, 4), (6, 8), (12, 11)):
        dashboard = get(seeded_client, months)
        assert dashboard["kpis"]["deals_won"] == deals_won
        assert dashboard["kpis"]["revenue_won"] == sum(m["revenue_won"] for m in dashboard["monthly"])
        assert all(m["deals_won"] >= 1 for m in dashboard["monthly"][-6:])
    assert get(seeded_client)["kpis"]["late_count"] == 3


@pytest.mark.req("D-1")
def test_the_range_is_3_6_or_12_months_starting_at_6(client):
    assert get(client)["months"] == 6
    assert len(get(client)["monthly"]) == 6
    for months in (3, 6, 12):
        assert get(client, months)["months"] == months
        assert len(get(client, months)["monthly"]) == months
    for months in (0, 1, 4, 24, "six", ""):
        response = client.get("/api/dashboard", params={"months": months})
        assert response.status_code == 422, months
        assert response.json()["detail"][0]["loc"] == ["query", "months"]


def add_deal(client, **body):
    return created(client.post("/api/deals", json={"name": "Deal", **body}))


@pytest.mark.req("D-3", "R-8")
def test_months_with_nothing_won_are_zero_oldest_first_with_the_current_month(client, today):
    add_deal(client, stage="won", value=5_000, close_date="2026-09-14")
    dashboard = get(client, 6)
    assert dashboard["monthly"] == [
        {"month": "2026-07", "deals_won": 0, "revenue_won": 0},
        {"month": "2026-08", "deals_won": 0, "revenue_won": 0},
        {"month": "2026-09", "deals_won": 1, "revenue_won": 5_000},
        {"month": "2026-10", "deals_won": 0, "revenue_won": 0},
        {"month": "2026-11", "deals_won": 0, "revenue_won": 0},
        {"month": "2026-12", "deals_won": 0, "revenue_won": 0},
    ]
    assert (dashboard["kpis"]["deals_won"], dashboard["kpis"]["revenue_won"]) == (1, 5_000)
    assert get(client, 3)["kpis"]["deals_won"] == 0


@pytest.mark.req("D-3", "R-8")
def test_the_months_roll_over_the_year(on_day):
    client = on_day(date(2027, 1, 15))
    assert [m["month"] for m in get(client, 3)["monthly"]] == ["2026-11", "2026-12", "2027-01"]
    assert [m["month"] for m in get(client, 12)["monthly"]][:2] == ["2026-02", "2026-03"]


@pytest.mark.req("R-8")
def test_a_deal_counts_in_the_month_of_its_close_date_up_to_the_last_day(client):
    won = [
        ("2026-06-30", 16_000), ("2026-07-01", 32_000), ("2026-11-30", 1_000),
        ("2026-12-01", 2_000), ("2026-12-31", 4_000), ("2027-01-01", 8_000),
    ]
    for close_date, value in won:
        add_deal(client, stage="won", value=value, close_date=close_date)
    add_deal(client, stage="lost", value=64_000, close_date="2026-12-10")
    add_deal(client, stage="negotiation", value=128_000, close_date="2026-12-10")
    monthly = {m["month"]: m["revenue_won"] for m in get(client, 6)["monthly"]}
    assert monthly == {"2026-07": 32_000, "2026-08": 0, "2026-09": 0, "2026-10": 0, "2026-11": 1_000, "2026-12": 6_000}
    assert get(client, 6)["kpis"]["revenue_won"] == 39_000


@pytest.mark.req("D-2", "D-9", "R-7")
def test_open_by_stage_has_the_four_open_stages_and_adds_up_to_the_open_pipeline(seeded_client, client):
    for one in (seeded_client, client):
        dashboard = get(one)
        assert [s["stage"] for s in dashboard["open_by_stage"]] == ["new", "qualified", "proposal", "negotiation"]
        assert sum(s["value"] for s in dashboard["open_by_stage"]) == dashboard["kpis"]["open_value"]
        assert sum(s["count"] for s in dashboard["open_by_stage"]) == dashboard["kpis"]["open_count"]


@pytest.mark.req("D-2", "D-9", "R-7")
def test_an_empty_database_gives_zeros(client):
    dashboard = get(client)
    assert dashboard["kpis"] == {"open_value": 0, "open_count": 0, "late_count": 0, "expected_revenue": 0, "revenue_won": 0, "deals_won": 0}
    assert dashboard["open_by_stage"] == [{"stage": s, "value": 0, "count": 0} for s in rules.OPEN_STAGE_KEYS]
    assert dashboard["funnel"]["win_rate"] is None
    assert all(step["value"] == 0 and step["share"] is None for step in dashboard["funnel"]["steps"])
    assert dashboard["lost"] == {"count": 0, "value": 0}
    assert dashboard["follow_ups"] == {"overdue": [], "today": [], "upcoming": []}
    assert dashboard["recent_activity"] == []


@pytest.mark.req("D-2", "R-5", "R-7")
def test_late_deals_are_open_deals_closing_before_today(client, today):
    for stage, days in (("proposal", -1), ("proposal", 0), ("negotiation", 1), ("new", None), ("won", -5), ("lost", -5)):
        add_deal(client, stage=stage, close_date=None if days is None else (today + timedelta(days=days)).isoformat())
    kpis = get(client)["kpis"]
    assert (kpis["open_count"], kpis["late_count"]) == (4, 1)


@pytest.mark.req("D-2", "R-2", "R-7")
def test_expected_revenue_of_the_open_pipeline_is_rounded_once(client, today):
    for _ in range(3):
        add_deal(client, stage="proposal", value=333, probability=1)  # $3.33 each
    add_deal(client, stage="won", value=10_000)
    assert get(client)["kpis"]["expected_revenue"] == 10


@pytest.mark.req("D-4", "R-9")
def test_the_funnel_counts_what_each_deal_reached(client, engine, today):
    created_new = add_deal(client, stage="new", value=1_000)
    at_qualified = add_deal(client, stage="qualified", value=2_000)
    to_proposal = add_deal(client, stage="new", value=4_000)
    ok(client.patch(f"/api/deals/{to_proposal['id']}", json={"stage": "proposal"}))
    lost_late = add_deal(client, stage="qualified", value=8_000)
    ok(client.post(f"/api/deals/{lost_late['id']}/move", json={"stage": "negotiation", "index": 0}))
    ok(client.post(f"/api/deals/{lost_late['id']}/move", json={"stage": "lost", "index": 0}))
    lost_early = add_deal(client, stage="lost", value=16_000)
    won = add_deal(client, stage="proposal", value=32_000)
    ok(client.patch(f"/api/deals/{won['id']}", json={"stage": "won"}))
    back = add_deal(client, stage="negotiation", value=64_000)
    ok(client.patch(f"/api/deals/{back['id']}", json={"stage": "qualified"}))

    # Deleting stage-change entries changes the timelines, not the funnel.
    funnel = get(client)["funnel"]
    with engine.begin() as conn:
        conn.execute(delete(activities).where(activities.c.source == "stage_change"))
    assert get(client)["funnel"] == funnel
    assert expected_dashboard(today, 6)["funnel"] == funnel

    # Furthest step: New for the deal still new, Qualified for the one created there, Proposal,
    # Negotiation for the deal lost after it and the one moved back from it, Won; nothing for the
    # deal created lost.
    reached = {
        created_new["id"]: 0, at_qualified["id"]: 1, to_proposal["id"]: 2, lost_late["id"]: 3,
        back["id"]: 3, won["id"]: 4,
    }
    value_of = {d["id"]: d["value"] for d in ok(client.get("/api/deals"))}
    assert lost_early["id"] not in reached
    counts = [sum(1 for step in reached.values() if step >= index) for index in range(5)]
    values = [sum(value_of[id] for id, step in reached.items() if step >= index) for index in range(5)]
    assert counts == [6, 5, 4, 3, 1]
    assert values == [111_000, 110_000, 108_000, 104_000, 32_000]
    assert [s["count"] for s in funnel["steps"]] == counts
    assert [s["value"] for s in funnel["steps"]] == values
    assert [s["share"] for s in funnel["steps"]] == [None, 110 / 111, 108 / 110, 104 / 108, 32 / 104]
    assert (funnel["won_count"], funnel["lost_count"], funnel["win_rate"]) == (1, 2, 1 / 3)


@pytest.mark.req("D-4", "R-9")
def test_won_is_the_last_step_only_for_deals_won_now(client):
    reopened = add_deal(client, stage="proposal", value=10_000)
    ok(client.patch(f"/api/deals/{reopened['id']}", json={"stage": "won"}))
    ok(client.patch(f"/api/deals/{reopened['id']}", json={"stage": "negotiation"}))
    funnel = get(client)["funnel"]
    assert [s["count"] for s in funnel["steps"]] == [1, 1, 1, 1, 0]
    assert funnel["won_count"] == 0


@pytest.mark.req("D-4")
def test_a_share_is_none_after_a_step_with_nothing(client):
    add_deal(client, stage="won", value=0)
    steps = get(client)["funnel"]["steps"]
    assert [s["count"] for s in steps] == [1, 1, 1, 1, 1]
    assert [s["share"] for s in steps] == [None, None, None, None, None]


@pytest.mark.req("D-4")
def test_the_win_rate_is_none_until_something_closes(client):
    add_deal(client, stage="negotiation", value=10_000)
    assert get(client)["funnel"]["win_rate"] is None
    add_deal(client, stage="lost", value=10_000)
    assert get(client)["funnel"]["win_rate"] == 0
    add_deal(client, stage="won", value=10_000)
    assert get(client)["funnel"]["win_rate"] == 0.5
    assert get(client)["lost"] == {"count": 1, "value": 10_000}


@pytest.fixture
def maria(client):
    return created(client.post("/api/contacts", json={"name": "Maria Santos"}))


def follow_up(client, contact, days, done=False, description="Follow up"):
    when = None if days is None else (TODAY + timedelta(days=days)).isoformat()
    body = {"description": description, "contact_id": contact["id"], "follow_up_date": when, "follow_up_done": done}
    return created(client.post("/api/activities", json=body))


@pytest.mark.req("D-5", "R-6")
def test_follow_ups_are_grouped_and_soonest_first(client, maria):
    later = follow_up(client, maria, 9)
    old = follow_up(client, maria, -6)
    today_b = follow_up(client, maria, 0)
    recent = follow_up(client, maria, -1)
    today_a = follow_up(client, maria, 0)
    soon = follow_up(client, maria, 1)
    follow_up(client, maria, -3, done=True)
    follow_up(client, maria, None)
    groups = get(client)["follow_ups"]
    assert {group: [a["id"] for a in items] for group, items in groups.items()} == {
        "overdue": [old["id"], recent["id"]],
        "today": [today_b["id"], today_a["id"]],
        "upcoming": [soon["id"], later["id"]],
    }
    assert groups["overdue"][0]["follow_up_days"] == -6
    assert groups["overdue"][0]["contact"] == {"id": maria["id"], "name": "Maria Santos"}


@pytest.mark.req("D-6")
def test_recent_activity_is_the_ten_latest_newest_first(client, maria):
    logged = []
    for n in range(12):
        body = {"description": f"Note {n}", "contact_id": maria["id"], "occurred_at": f"2026-12-{n + 1:02d}T10:00:00Z"}
        logged.append(created(client.post("/api/activities", json=body)))
    deal = add_deal(client, stage="new")
    ok(client.patch(f"/api/deals/{deal['id']}", json={"stage": "qualified"}))
    recent = get(client)["recent_activity"]
    assert len(recent) == 10
    assert recent[0]["source"] == "stage_change"
    assert [a["id"] for a in recent[1:]] == [a["id"] for a in logged[::-1][:9]]


@pytest.mark.req("D-7")
def test_the_figures_change_when_a_deal_is_won(seeded_client, today):
    before = get(seeded_client)
    deal = next(d for d in ok(seeded_client.get("/api/deals")) if d["stage"] == "negotiation")
    ok(seeded_client.post(f"/api/deals/{deal['id']}/move", json={"stage": "won", "index": 0}))
    after = get(seeded_client)
    assert after["kpis"]["revenue_won"] == before["kpis"]["revenue_won"] + deal["value"]
    assert after["kpis"]["deals_won"] == before["kpis"]["deals_won"] + 1
    assert after["kpis"]["open_value"] == before["kpis"]["open_value"] - deal["value"]
    assert after["kpis"]["open_count"] == before["kpis"]["open_count"] - 1
    assert after["monthly"][-1]["deals_won"] == before["monthly"][-1]["deals_won"] + 1
    assert after["funnel"]["steps"][-1]["count"] == before["funnel"]["steps"][-1]["count"] + 1
    assert after["funnel"]["win_rate"] > before["funnel"]["win_rate"]
    assert after["recent_activity"][0]["description"] == "Moved from Negotiation to Won"
    assert shown(after) == expected_dashboard(today, 6)


@pytest.mark.req("D-7")
def test_the_figures_change_when_a_follow_up_is_added_or_done(seeded_client):
    before = get(seeded_client)["follow_ups"]
    added = follow_up(seeded_client, {"id": 3}, 0, description="Call Priya back")
    assert [a["id"] for a in get(seeded_client)["follow_ups"]["today"]] == [*(a["id"] for a in before["today"]), added["id"]]
    ok(seeded_client.patch(f"/api/activities/{added['id']}", json={"follow_up_done": True}))
    overdue = before["overdue"][0]
    ok(seeded_client.patch(f"/api/activities/{overdue['id']}", json={"follow_up_done": True}))
    after = get(seeded_client)["follow_ups"]
    assert after["today"] == before["today"]
    assert [a["id"] for a in after["overdue"]] == [a["id"] for a in before["overdue"][1:]]
