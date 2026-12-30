from datetime import timedelta

import pytest

from accountable import clock
from tests.conftest import created, field_error, ok


@pytest.fixture
def people(client):
    """A contact and a deal where someone else is the main contact."""
    maria = created(client.post("/api/contacts", json={"name": "Maria Santos"}))
    daniel = created(client.post("/api/contacts", json={"name": "Daniel Okafor"}))
    deal = created(client.post("/api/deals", json={"name": "Fleet refit", "main_contact_id": daniel["id"], "stage": "proposal"}))
    return maria, deal


def log(client, **body):
    return created(client.post("/api/activities", json={"description": "Called about the quote.", **body}))


def now_text():
    return clock.now().isoformat().replace("+00:00", "Z")


@pytest.mark.req("A-1")
def test_log_on_a_contact_with_the_defaults(client, people):
    maria, _ = people
    activity = log(client, contact_id=maria["id"])
    assert {k: activity[k] for k in ("type", "description", "contact", "deal", "source", "follow_up_date", "follow_up_done")} == {
        "type": "note", "description": "Called about the quote.", "contact": {"id": maria["id"], "name": "Maria Santos"},
        "deal": None, "source": "user", "follow_up_date": None, "follow_up_done": False,
    }
    assert activity["occurred_at"] == now_text()
    assert (activity["follow_up_state"], activity["follow_up_days"]) == (None, None)


@pytest.mark.req("A-1", "A-2")
def test_logged_from_a_deal_it_links_only_the_deal(client, people):
    _, deal = people
    activity = log(client, type="call", deal_id=deal["id"])
    assert activity["deal"] == {"id": deal["id"], "name": "Fleet refit"}
    assert activity["contact"] is None


@pytest.mark.req("A-1")
def test_when_it_happened_and_a_follow_up_are_kept(client, people, today):
    maria, deal = people
    activity = log(
        client, type="email", contact_id=maria["id"], deal_id=deal["id"], occurred_at="2026-12-20T14:30:00Z",
        follow_up_date=(today + timedelta(days=3)).isoformat(),
    )
    assert activity["occurred_at"] == "2026-12-20T14:30:00Z"
    assert (activity["type"], activity["follow_up_state"], activity["follow_up_days"]) == ("email", "upcoming", 3)
    assert activity["contact"]["id"] == maria["id"] and activity["deal"]["id"] == deal["id"]


@pytest.mark.req("A-1")
def test_a_time_in_another_zone_is_stored_in_utc_and_one_with_no_zone_is_taken_as_utc(client, people):
    maria, _ = people
    assert log(client, contact_id=maria["id"], occurred_at="2026-12-20T09:30:00-05:00")["occurred_at"] == "2026-12-20T14:30:00Z"
    assert log(client, contact_id=maria["id"], occurred_at="2026-12-20T14:30:00")["occurred_at"] == "2026-12-20T14:30:00Z"


@pytest.mark.req("A-1")
@pytest.mark.parametrize("field, body", [("type", {"type": "meeting"}), ("description", {"description": " "})])
def test_the_type_and_description_are_checked(client, people, field, body):
    maria, _ = people
    field_error(client.post("/api/activities", json={"description": "Hello", "contact_id": maria["id"], **body}), field)


@pytest.mark.req("A-2")
def test_an_activity_needs_a_contact_or_a_deal(client):
    response = client.post("/api/activities", json={"description": "Floating note"})
    assert response.status_code == 422
    assert "contact or a deal" in response.json()["detail"][0]["msg"]
    response = client.post("/api/activities", json={"description": "Floating note", "contact_id": None, "deal_id": None})
    assert response.status_code == 422


@pytest.mark.req("A-2")
@pytest.mark.parametrize("field, message", [("contact_id", "Contact not found"), ("deal_id", "Deal not found")])
def test_links_to_records_that_dont_exist_are_field_errors(client, people, field, message):
    maria, deal = people
    assert field_error(client.post("/api/activities", json={"description": "Hi", field: 999}), field) == message
    activity = log(client, contact_id=maria["id"], deal_id=deal["id"])
    assert field_error(client.patch(f"/api/activities/{activity['id']}", json={field: 999}), field) == message


@pytest.mark.req("A-2")
def test_an_edit_can_change_either_link_as_long_as_one_remains(client, people):
    maria, deal = people
    activity = log(client, contact_id=maria["id"])
    both = ok(client.patch(f"/api/activities/{activity['id']}", json={"deal_id": deal["id"]}))
    assert (both["contact"]["id"], both["deal"]["id"]) == (maria["id"], deal["id"])
    deal_only = ok(client.patch(f"/api/activities/{activity['id']}", json={"contact_id": None}))
    assert (deal_only["contact"], deal_only["deal"]["id"]) == (None, deal["id"])

    assert "contact or a deal" in field_error(client.patch(f"/api/activities/{activity['id']}", json={"deal_id": None}), "deal_id")
    response = client.patch(f"/api/activities/{activity['id']}", json={"deal_id": None, "contact_id": None})
    field_error(response, "contact_id")
    assert ok(client.get(f"/api/deals/{deal['id']}/timeline"))[0]["id"] == activity["id"]


@pytest.mark.req("A-3")
def test_mark_a_follow_up_done_and_reopen_it(client, people, today):
    maria, _ = people
    activity = log(client, contact_id=maria["id"], follow_up_date=(today - timedelta(days=2)).isoformat())
    assert (activity["follow_up_state"], activity["follow_up_days"]) == ("overdue", -2)
    done = ok(client.patch(f"/api/activities/{activity['id']}", json={"follow_up_done": True}))
    assert (done["follow_up_done"], done["follow_up_state"], done["follow_up_days"]) == (True, "done", -2)
    reopened = ok(client.patch(f"/api/activities/{activity['id']}", json={"follow_up_done": False}))
    assert (reopened["follow_up_done"], reopened["follow_up_state"]) == (False, "overdue")


@pytest.mark.req("A-3")
def test_follow_up_state_today_and_upcoming(client, people, today):
    maria, _ = people
    assert log(client, contact_id=maria["id"], follow_up_date=today.isoformat())["follow_up_state"] == "today"
    assert log(client, contact_id=maria["id"], follow_up_date=(today + timedelta(days=1)).isoformat())["follow_up_state"] == "upcoming"


@pytest.mark.req("A-3")
def test_removing_the_follow_up_date_also_clears_done(client, people, today):
    maria, _ = people
    activity = log(client, contact_id=maria["id"], follow_up_date=today.isoformat(), follow_up_done=True)
    assert activity["follow_up_state"] == "done"
    cleared = ok(client.patch(f"/api/activities/{activity['id']}", json={"follow_up_date": None}))
    assert (cleared["follow_up_date"], cleared["follow_up_done"], cleared["follow_up_state"]) == (None, False, None)


@pytest.mark.req("A-3")
def test_only_a_follow_up_with_a_date_can_be_done(client, people, today):
    maria, _ = people
    response = client.post("/api/activities", json={"description": "Hi", "contact_id": maria["id"], "follow_up_done": True})
    field_error(response, "follow_up_done")
    activity = log(client, contact_id=maria["id"])
    field_error(client.patch(f"/api/activities/{activity['id']}", json={"follow_up_done": True}), "follow_up_done")
    with_date = log(client, contact_id=maria["id"], follow_up_date=today.isoformat())
    both = client.patch(f"/api/activities/{with_date['id']}", json={"follow_up_date": None, "follow_up_done": True})
    field_error(both, "follow_up_done")


@pytest.mark.req("A-4")
def test_edit_changes_only_the_fields_sent(client, people, today):
    maria, _ = people
    activity = log(client, type="call", contact_id=maria["id"], follow_up_date=today.isoformat())
    edited = ok(client.patch(f"/api/activities/{activity['id']}", json={"description": "Agreed to review the quote."}))
    assert (edited["description"], edited["type"], edited["follow_up_date"]) == ("Agreed to review the quote.", "call", today.isoformat())
    moved = ok(client.patch(f"/api/activities/{activity['id']}", json={"occurred_at": "2026-12-01T09:00:00Z", "type": "email"}))
    assert (moved["occurred_at"], moved["type"]) == ("2026-12-01T09:00:00Z", "email")


@pytest.mark.req("A-4")
@pytest.mark.parametrize(
    "body", [{"description": None}, {"type": None}, {"occurred_at": None}, {"follow_up_done": None}, {"source": "user"}]
)
def test_an_edit_cannot_remove_what_an_activity_must_have(client, people, body):
    maria, _ = people
    activity = log(client, contact_id=maria["id"])
    assert client.patch(f"/api/activities/{activity['id']}", json=body).status_code == 422


@pytest.mark.req("A-4")
def test_delete_an_activity(client, people):
    maria, _ = people
    activity = log(client, contact_id=maria["id"])
    assert client.delete(f"/api/activities/{activity['id']}").status_code == 204
    assert ok(client.get(f"/api/contacts/{maria['id']}/timeline")) == []


@pytest.mark.req("A-4")
@pytest.mark.parametrize("method", ["patch", "delete"])
def test_unknown_activities_are_404(client, method):
    kwargs = {"json": {"description": "X"}} if method == "patch" else {}
    response = getattr(client, method)("/api/activities/999", **kwargs)
    assert response.status_code == 404
    assert response.json() == {"detail": "Activity 999 not found"}


@pytest.mark.req("A-4")
def test_a_stage_change_entry_can_be_edited_and_deleted_without_changing_the_funnel(client, people):
    _, deal = people
    ok(client.patch(f"/api/deals/{deal['id']}", json={"stage": "negotiation"}))
    [entry] = ok(client.get(f"/api/deals/{deal['id']}/timeline"))
    assert entry["source"] == "stage_change"
    funnel = ok(client.get("/api/dashboard"))["funnel"]

    edited = ok(client.patch(f"/api/activities/{entry['id']}", json={"description": "Moved after the pricing call"}))
    assert (edited["description"], edited["source"]) == ("Moved after the pricing call", "stage_change")
    assert client.delete(f"/api/activities/{entry['id']}").status_code == 204
    assert ok(client.get(f"/api/deals/{deal['id']}/timeline")) == []
    assert ok(client.get("/api/dashboard"))["funnel"] == funnel
    assert [s["count"] for s in funnel["steps"]] == [1, 1, 1, 1, 0]
