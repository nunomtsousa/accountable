"""What a stage change does when a deal is created (R-4) or edited (R-3). Moves are in test_move.py."""

from datetime import timedelta

import pytest
from sqlalchemy import select

from accountable import clock
from accountable.crm import rules
from accountable.crm.tables import deal_stage_events
from tests.conftest import created, ok, rows


def add(client, **body):
    return created(client.post("/api/deals", json={"name": "Fleet refit", **body}))


def events(engine, deal_id):
    with engine.connect() as conn:
        found = rows(conn, select(deal_stage_events).where(deal_stage_events.c.deal_id == deal_id).order_by(deal_stage_events.c.id))
    return [(e["from_stage"], e["to_stage"]) for e in found]


def column(client, stage):
    return [d["id"] for d in ok(client.get("/api/deals")) if d["stage"] == stage]


def positions(client, stage):
    return [d["position"] for d in ok(client.get("/api/deals")) if d["stage"] == stage]


@pytest.mark.req("R-4")
@pytest.mark.parametrize("stage", rules.STAGE_KEYS)
def test_a_deal_created_at_a_stage_takes_its_default_probability(client, stage):
    assert add(client, stage=stage)["probability"] == rules.default_probability(stage)


@pytest.mark.req("R-4")
def test_a_probability_given_at_creation_is_kept(client):
    assert add(client, stage="proposal", probability=65)["probability"] == 65
    assert add(client, stage="won", probability=90)["probability"] == 90


@pytest.mark.req("R-4")
@pytest.mark.parametrize("stage", ["won", "lost"])
def test_a_deal_created_won_or_lost_with_no_close_date_gets_today(client, today, stage):
    assert add(client, stage=stage)["close_date"] == today.isoformat()
    earlier = (today - timedelta(days=20)).isoformat()
    assert add(client, stage=stage, close_date=earlier)["close_date"] == earlier


@pytest.mark.req("R-4")
def test_an_open_deal_created_with_no_close_date_keeps_none(client):
    assert add(client, stage="negotiation")["close_date"] is None


@pytest.mark.req("R-4")
def test_a_new_deal_goes_to_the_top_of_its_column(client):
    first = add(client, stage="qualified")
    second = add(client, stage="qualified")
    third = add(client, stage="qualified")
    add(client, stage="new")
    assert column(client, "qualified") == [third["id"], second["id"], first["id"]]
    assert positions(client, "qualified") == [0, 1, 2]
    assert third["position"] == 0


@pytest.mark.req("R-4")
def test_creating_a_deal_records_its_first_stage_event_and_no_timeline_entry(client, engine):
    deal = add(client, stage="proposal")
    assert events(engine, deal["id"]) == [(None, "proposal")]
    assert ok(client.get(f"/api/deals/{deal['id']}/timeline")) == []


@pytest.mark.req("R-3")
def test_a_new_stage_sets_its_default_probability(client):
    deal = add(client, stage="proposal", probability=65)
    assert ok(client.patch(f"/api/deals/{deal['id']}", json={"stage": "negotiation"}))["probability"] == 75


@pytest.mark.req("R-3")
def test_a_probability_sent_with_the_new_stage_is_kept(client):
    deal = add(client, stage="proposal")
    updated = ok(client.patch(f"/api/deals/{deal['id']}", json={"stage": "negotiation", "probability": 60}))
    assert (updated["stage"], updated["probability"]) == ("negotiation", 60)


@pytest.mark.req("R-3")
def test_a_probability_set_by_hand_stays_until_the_stage_changes(client):
    deal = add(client, stage="qualified")
    ok(client.patch(f"/api/deals/{deal['id']}", json={"probability": 33}))
    assert ok(client.patch(f"/api/deals/{deal['id']}", json={"value": 9_000}))["probability"] == 33
    assert ok(client.patch(f"/api/deals/{deal['id']}", json={"stage": "qualified"}))["probability"] == 33
    assert ok(client.patch(f"/api/deals/{deal['id']}", json={"stage": "proposal"}))["probability"] == 50


@pytest.mark.req("R-3")
@pytest.mark.parametrize("stage", ["won", "lost"])
def test_won_or_lost_sets_the_close_date_to_today_unless_one_is_sent(client, today, stage):
    later = (today + timedelta(days=40)).isoformat()
    earlier = (today - timedelta(days=3)).isoformat()

    deal = add(client, stage="negotiation", close_date=later)
    assert ok(client.patch(f"/api/deals/{deal['id']}", json={"stage": stage}))["close_date"] == today.isoformat()

    deal = add(client, stage="negotiation", close_date=later)
    sent = ok(client.patch(f"/api/deals/{deal['id']}", json={"stage": stage, "close_date": earlier}))
    assert sent["close_date"] == earlier

    deal = add(client, stage="negotiation", close_date=later)
    cleared = ok(client.patch(f"/api/deals/{deal['id']}", json={"stage": stage, "close_date": None}))
    assert cleared["close_date"] == today.isoformat()


@pytest.mark.req("R-3")
def test_moving_back_to_an_open_stage_keeps_the_close_date(client, today):
    earlier = (today - timedelta(days=5)).isoformat()
    deal = add(client, stage="won", close_date=earlier)
    reopened = ok(client.patch(f"/api/deals/{deal['id']}", json={"stage": "negotiation"}))
    assert (reopened["close_date"], reopened["probability"], reopened["is_late"], reopened["days_late"]) == (earlier, 75, True, 5)


@pytest.mark.req("R-3", "R-11")
def test_the_deal_goes_to_the_top_of_its_new_column_and_both_close_up(client):
    proposal = [add(client, stage="proposal")["id"] for _ in range(3)][::-1]
    negotiation = [add(client, stage="negotiation")["id"] for _ in range(2)][::-1]
    assert column(client, "proposal") == proposal

    moved = ok(client.patch(f"/api/deals/{proposal[1]}", json={"stage": "negotiation"}))
    assert moved["position"] == 0
    assert column(client, "negotiation") == [proposal[1], *negotiation]
    assert column(client, "proposal") == [proposal[0], proposal[2]]
    assert positions(client, "negotiation") == [0, 1, 2]
    assert positions(client, "proposal") == [0, 1]


@pytest.mark.req("R-3")
def test_a_stage_change_records_an_event_and_a_timeline_note(client, engine):
    deal = add(client, stage="proposal")
    ok(client.patch(f"/api/deals/{deal['id']}", json={"stage": "negotiation"}))
    assert events(engine, deal["id"]) == [(None, "proposal"), ("proposal", "negotiation")]

    [entry] = ok(client.get(f"/api/deals/{deal['id']}/timeline"))
    assert entry["description"] == "Moved from Proposal to Negotiation"
    assert (entry["type"], entry["source"], entry["contact"]) == ("note", "stage_change", None)
    assert entry["deal"] == {"id": deal["id"], "name": "Fleet refit"}
    assert entry["occurred_at"] == clock.now().isoformat().replace("+00:00", "Z")
    assert entry["follow_up_state"] is None


@pytest.mark.req("R-3")
def test_an_edit_that_keeps_the_stage_leaves_position_events_and_timeline_alone(client, engine):
    first = add(client, stage="qualified")
    add(client, stage="qualified")
    add(client, stage="qualified")
    assert ok(client.get(f"/api/deals/{first['id']}"))["position"] == 2

    ok(client.patch(f"/api/deals/{first['id']}", json={"name": "Fleet refit, phase 1", "value": 1_000}))
    same = ok(client.patch(f"/api/deals/{first['id']}", json={"stage": "qualified"}))
    assert same["position"] == 2
    assert events(engine, first["id"]) == [(None, "qualified")]
    assert ok(client.get(f"/api/deals/{first['id']}/timeline")) == []


@pytest.mark.req("R-3")
def test_a_failed_edit_changes_nothing(client, engine):
    deal = add(client, stage="proposal")
    response = client.patch(f"/api/deals/{deal['id']}", json={"stage": "negotiation", "main_contact_id": 999})
    assert response.status_code == 422
    assert ok(client.get(f"/api/deals/{deal['id']}")) == deal
    assert events(engine, deal["id"]) == [(None, "proposal")]
