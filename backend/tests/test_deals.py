from datetime import timedelta

import pytest

from tests.conftest import created, field_error, ok

pytestmark = pytest.mark.req("DL-1")


def add(client, **body):
    return created(client.post("/api/deals", json={"name": "Fleet refit", **body}))


def test_create_with_the_defaults(client):
    deal = add(client)
    assert {k: deal[k] for k in ("name", "stage", "value", "probability", "close_date", "position", "organization", "main_contact")} == {
        "name": "Fleet refit", "stage": "new", "value": 0, "probability": 10, "close_date": None, "position": 0,
        "organization": None, "main_contact": None,
    }
    assert (deal["expected_revenue"], deal["is_late"], deal["days_late"]) == (0, False, 0)


def test_create_with_every_field_and_read_it_back(client, today):
    org = created(client.post("/api/organizations", json={"name": "Harbor & Pine Logistics"}))
    person = created(client.post("/api/contacts", json={"name": "Maria Santos", "organization_id": org["id"]}))
    deal = add(
        client, organization_id=org["id"], main_contact_id=person["id"], stage="proposal", value=48_000,
        probability=40, close_date=(today + timedelta(days=30)).isoformat(),
    )
    assert deal["organization"] == {"id": org["id"], "name": "Harbor & Pine Logistics"}
    assert deal["main_contact"] == {"id": person["id"], "name": "Maria Santos"}
    assert (deal["stage"], deal["value"], deal["probability"], deal["expected_revenue"]) == ("proposal", 48_000, 40, 19_200)
    assert ok(client.get(f"/api/deals/{deal['id']}")) == deal


def test_expected_revenue_of_a_deal_rounds_half_up(client):
    assert add(client, value=25_001, probability=50)["expected_revenue"] == 12_501


@pytest.mark.parametrize("value", [-1, 1.5, "lots", None])
def test_the_value_is_whole_dollars_and_not_negative(client, value):
    field_error(client.post("/api/deals", json={"name": "Deal", "value": value}), "value")


@pytest.mark.parametrize("probability", [-1, 101, 12.5])
def test_the_probability_is_0_to_100(client, probability):
    field_error(client.post("/api/deals", json={"name": "Deal", "probability": probability}), "probability")


def test_0_and_100_are_allowed(client):
    assert add(client, probability=0)["probability"] == 0
    assert add(client, probability=100)["probability"] == 100


@pytest.mark.parametrize("body", [{}, {"name": ""}])
def test_a_name_is_required(client, body):
    field_error(client.post("/api/deals", json=body), "name")


def test_the_stage_must_be_one_of_six(client):
    field_error(client.post("/api/deals", json={"name": "Deal", "stage": "pending"}), "stage")


@pytest.mark.parametrize("field, message", [("organization_id", "Organization not found"), ("main_contact_id", "Contact not found")])
def test_links_to_records_that_dont_exist_are_field_errors(client, field, message):
    assert field_error(client.post("/api/deals", json={"name": "Deal", field: 999}), field) == message
    deal = add(client)
    assert field_error(client.patch(f"/api/deals/{deal['id']}", json={field: 999}), field) == message
    assert ok(client.get("/api/deals")) == [deal]


def test_update_changes_only_the_fields_sent(client, today):
    org = created(client.post("/api/organizations", json={"name": "Harbor & Pine Logistics"}))
    deal = add(client, organization_id=org["id"], value=10_000, close_date=today.isoformat())
    updated = ok(client.patch(f"/api/deals/{deal['id']}", json={"value": 12_000}))
    assert (updated["value"], updated["organization"], updated["close_date"], updated["probability"]) == (
        12_000, deal["organization"], today.isoformat(), 10,
    )
    cleared = ok(client.patch(f"/api/deals/{deal['id']}", json={"organization_id": None, "close_date": None}))
    assert (cleared["organization"], cleared["close_date"], cleared["value"]) == (None, None, 12_000)


@pytest.mark.parametrize("body", [{"name": None}, {"stage": None}, {"value": None}, {"probability": None}, {"value": -5}])
def test_required_fields_cannot_be_removed(client, body):
    deal = add(client, value=500)
    assert client.patch(f"/api/deals/{deal['id']}", json=body).status_code == 422
    assert ok(client.get(f"/api/deals/{deal['id']}")) == deal


def test_a_won_deal_keeps_a_close_date(client):
    deal = add(client, stage="won")
    assert field_error(client.patch(f"/api/deals/{deal['id']}", json={"close_date": None}), "close_date")
    assert ok(client.get(f"/api/deals/{deal['id']}"))["close_date"] == deal["close_date"]


@pytest.mark.req("DL-4")
def test_each_deal_says_whether_it_is_late_and_by_how_many_days(client, today):
    def late(stage, days_ago):
        close = None if days_ago is None else (today - timedelta(days=days_ago)).isoformat()
        deal = add(client, stage=stage, close_date=close)
        return deal["is_late"], deal["days_late"]

    assert late("proposal", 1) == (True, 1)
    assert late("negotiation", 11) == (True, 11)
    assert late("new", 0) == (False, 0)
    assert late("qualified", -1) == (False, 0)
    assert late("qualified", None) == (False, 0)
    assert late("won", 30) == (False, 0)
    assert late("lost", 30) == (False, 0)


@pytest.mark.req("DL-4")
def test_moving_the_close_date_ahead_ends_the_lateness(client, today):
    deal = add(client, stage="proposal", close_date=(today - timedelta(days=4)).isoformat())
    assert deal["is_late"]
    moved = ok(client.patch(f"/api/deals/{deal['id']}", json={"close_date": (today + timedelta(days=4)).isoformat()}))
    assert (moved["is_late"], moved["days_late"]) == (False, 0)


@pytest.mark.req("DL-4")
def test_the_sample_data_has_three_late_deals(seeded_client):
    late = [d for d in ok(seeded_client.get("/api/deals")) if d["is_late"]]
    assert sorted(d["days_late"] for d in late) == [4, 9, 11]


def test_the_list_is_in_pipeline_order_and_column_order(seeded_client):
    order = ["new", "qualified", "proposal", "negotiation", "won", "lost"]
    listed = ok(seeded_client.get("/api/deals"))
    assert len(listed) == 30
    assert [(order.index(d["stage"]), d["position"]) for d in listed] == sorted((order.index(d["stage"]), d["position"]) for d in listed)


@pytest.mark.parametrize(
    "method, path",
    [("get", "/api/deals/999"), ("patch", "/api/deals/999"), ("delete", "/api/deals/999"),
     ("get", "/api/deals/999/impact"), ("get", "/api/deals/999/timeline")],
)
def test_unknown_ids_are_404(client, method, path):
    kwargs = {"json": {"name": "X"}} if method == "patch" else {}
    response = getattr(client, method)(path, **kwargs)
    assert response.status_code == 404
    assert response.json() == {"detail": "Deal 999 not found"}


@pytest.mark.req("DL-6")
def test_impact_counts_what_delete_then_does(seeded_client):
    deal_id = next(d["id"] for d in ok(seeded_client.get("/api/deals")) if d["name"] == "Clinic scheduling rollout")
    timeline = ok(seeded_client.get(f"/api/deals/{deal_id}/timeline"))
    assert any(a["source"] == "stage_change" for a in timeline)
    impact = ok(seeded_client.get(f"/api/deals/{deal_id}/impact"))
    assert impact == {"activities": len(timeline)}

    contacts_with_entries = {a["contact"]["id"] for a in timeline if a["contact"]}
    assert seeded_client.delete(f"/api/deals/{deal_id}").status_code == 204
    assert seeded_client.get(f"/api/deals/{deal_id}").status_code == 404
    for contact_id in contacts_with_entries:
        remaining = ok(seeded_client.get(f"/api/contacts/{contact_id}/timeline"))
        assert not {a["id"] for a in remaining} & {a["id"] for a in timeline}


@pytest.mark.req("DL-6")
def test_deleting_a_deal_closes_up_its_column(seeded_client):
    column = [d for d in ok(seeded_client.get("/api/deals")) if d["stage"] == "won"]
    assert seeded_client.delete(f"/api/deals/{column[1]['id']}").status_code == 204
    after = [d for d in ok(seeded_client.get("/api/deals")) if d["stage"] == "won"]
    assert [d["id"] for d in after] == [column[0]["id"], *(d["id"] for d in column[2:])]
    assert [d["position"] for d in after] == list(range(len(column) - 1))
