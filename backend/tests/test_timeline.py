from datetime import UTC, datetime

import pytest
from sqlalchemy import select

from accountable.crm.tables import activities, deals
from tests.conftest import created, ok, rows


def newest_first(timeline):
    keys = [(datetime.fromisoformat(a["occurred_at"]), a["id"]) for a in timeline]
    return keys == sorted(keys, reverse=True)


@pytest.mark.req("DL-5")
def test_a_deal_timeline_is_newest_first_with_its_stage_changes(seeded_client, seeded_engine):
    deal_id = 10  # Clinic scheduling rollout: New, Qualified, Proposal, with notes and calls
    timeline = ok(seeded_client.get(f"/api/deals/{deal_id}/timeline"))
    with seeded_engine.connect() as conn:
        expected = rows(conn, select(activities.c.id).where(activities.c.deal_id == deal_id))
    assert sorted(a["id"] for a in timeline) == sorted(a["id"] for a in expected)
    assert newest_first(timeline)
    assert [a["description"] for a in timeline if a["source"] == "stage_change"] == [
        "Moved from Qualified to Proposal", "Moved from New to Qualified",
    ]
    assert any(a["source"] == "user" for a in timeline)
    assert all(a["deal"] == {"id": deal_id, "name": "Clinic scheduling rollout"} for a in timeline)


@pytest.mark.req("DL-5")
def test_a_new_entry_goes_on_top(seeded_client):
    entry = created(seeded_client.post("/api/activities", json={"description": "Signed the pilot terms.", "deal_id": 10}))
    assert ok(seeded_client.get("/api/deals/10/timeline"))[0] == entry


@pytest.mark.req("C-5")
def test_a_contact_timeline_has_their_activities_and_their_deals_activities(seeded_client, seeded_engine):
    contact_id = 1  # Maria Santos: main contact on several deals, with activities of her own
    with seeded_engine.connect() as conn:
        led = {d["id"] for d in rows(conn, select(deals.c.id).where(deals.c.main_contact_id == contact_id))}
        expected = {
            a["id"] for a in rows(conn, select(activities)) if a["contact_id"] == contact_id or a["deal_id"] in led
        }
    timeline = ok(seeded_client.get(f"/api/contacts/{contact_id}/timeline"))
    ids = [a["id"] for a in timeline]
    assert len(ids) == len(set(ids)), "each activity appears once"
    assert set(ids) == expected
    assert newest_first(timeline)
    from_deals = [a for a in timeline if not a["contact"] or a["contact"]["id"] != contact_id]
    assert from_deals, "some come only from her deals"
    assert all(a["deal"] and a["deal"]["id"] in led for a in from_deals)
    assert any(a["source"] == "stage_change" for a in from_deals)


@pytest.fixture
def deal_with_two_people(client):
    maria = created(client.post("/api/contacts", json={"name": "Maria Santos"}))
    daniel = created(client.post("/api/contacts", json={"name": "Daniel Okafor"}))
    deal = created(client.post("/api/deals", json={"name": "Fleet refit", "main_contact_id": maria["id"]}))
    return maria, daniel, deal


@pytest.mark.req("C-5")
def test_an_activity_logged_on_a_deal_shows_for_its_main_contact_labelled_with_the_deal(client, deal_with_two_people):
    maria, daniel, deal = deal_with_two_people
    on_deal = created(client.post("/api/activities", json={"description": "Quote sent.", "deal_id": deal["id"]}))
    both = created(client.post("/api/activities", json={"description": "Call.", "deal_id": deal["id"], "contact_id": maria["id"]}))
    own = created(
        client.post("/api/activities", json={"description": "Coffee.", "contact_id": maria["id"], "occurred_at": "2026-12-01T10:00:00Z"})
    )
    other = created(client.post("/api/activities", json={"description": "Intro.", "contact_id": daniel["id"]}))

    timeline = ok(client.get(f"/api/contacts/{maria['id']}/timeline"))
    assert [a["id"] for a in timeline] == [both["id"], on_deal["id"], own["id"]]
    assert timeline[1]["deal"] == {"id": deal["id"], "name": "Fleet refit"}
    assert timeline[1]["contact"] is None
    assert other["id"] not in {a["id"] for a in timeline}


@pytest.mark.req("C-5")
def test_a_deals_activity_leaves_the_timeline_when_the_main_contact_changes(client, deal_with_two_people):
    maria, daniel, deal = deal_with_two_people
    on_deal = created(client.post("/api/activities", json={"description": "Quote sent.", "deal_id": deal["id"]}))
    hers = created(client.post("/api/activities", json={"description": "Call.", "deal_id": deal["id"], "contact_id": maria["id"]}))

    ok(client.patch(f"/api/deals/{deal['id']}", json={"main_contact_id": daniel["id"]}))
    assert [a["id"] for a in ok(client.get(f"/api/contacts/{maria['id']}/timeline"))] == [hers["id"]]
    assert {a["id"] for a in ok(client.get(f"/api/contacts/{daniel['id']}/timeline"))} == {on_deal["id"], hers["id"]}

    ok(client.patch(f"/api/deals/{deal['id']}", json={"main_contact_id": None}))
    assert ok(client.get(f"/api/contacts/{daniel['id']}/timeline")) == []


@pytest.mark.req("C-5", "DL-5")
def test_entries_at_the_same_moment_are_newest_id_first(client, deal_with_two_people):
    maria, _, deal = deal_with_two_people
    moment = datetime(2026, 12, 28, 9, 0, tzinfo=UTC).isoformat()
    first = created(client.post("/api/activities", json={"description": "One.", "deal_id": deal["id"], "occurred_at": moment}))
    second = created(client.post("/api/activities", json={"description": "Two.", "deal_id": deal["id"], "occurred_at": moment}))
    assert [a["id"] for a in ok(client.get(f"/api/deals/{deal['id']}/timeline"))] == [second["id"], first["id"]]
    assert [a["id"] for a in ok(client.get(f"/api/contacts/{maria['id']}/timeline"))] == [second["id"], first["id"]]
