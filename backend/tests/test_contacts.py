import pytest

from tests.conftest import created, field_error, ok

pytestmark = pytest.mark.req("C-1")


def add(client, **body):
    return created(client.post("/api/contacts", json={"name": "Maria Santos", **body}))


def test_create_with_every_field(client):
    org = created(client.post("/api/organizations", json={"name": "Harbor & Pine Logistics"}))
    contact = add(
        client, email="maria@harborpine.example", phone="+1 555 0101", job_title="Operations manager",
        organization_id=org["id"], status="customer",
    )
    assert {k: contact[k] for k in ("name", "email", "phone", "job_title", "status")} == {
        "name": "Maria Santos", "email": "maria@harborpine.example", "phone": "+1 555 0101",
        "job_title": "Operations manager", "status": "customer",
    }
    assert contact["organization"] == {"id": org["id"], "name": "Harbor & Pine Logistics"}


def test_the_status_defaults_to_lead_and_the_organization_is_optional(client):
    contact = add(client, email="")
    assert contact["status"] == "lead"
    assert contact["organization"] is None
    assert contact["email"] is None


@pytest.mark.parametrize("body", [{}, {"name": " "}])
def test_a_name_is_required(client, body):
    field_error(client.post("/api/contacts", json=body), "name")


def test_the_status_must_be_one_of_three(client):
    field_error(client.post("/api/contacts", json={"name": "Maria", "status": "vip"}), "status")


def test_an_organization_that_doesnt_exist_is_a_field_error(client):
    response = client.post("/api/contacts", json={"name": "Maria", "organization_id": 999})
    assert field_error(response, "organization_id") == "Organization not found"
    assert response.json()["detail"][0]["type"] == "value_error"
    assert ok(client.get("/api/contacts")) == []


def test_the_list_is_by_name(seeded_client):
    listed = ok(seeded_client.get("/api/contacts"))
    assert len(listed) == 25
    assert [c["name"].lower() for c in listed] == sorted(c["name"].lower() for c in listed)
    assert sum(1 for c in listed if c["organization"] is None) == 3


def test_the_page_has_the_deals_where_they_are_main_contact(seeded_client):
    deals = ok(seeded_client.get("/api/deals"))
    detail = ok(seeded_client.get("/api/contacts/1"))
    assert detail["name"] == "Maria Santos"
    assert detail["organization"] == {"id": 1, "name": "Harbor & Pine Logistics"}
    expected = sorted(d["id"] for d in deals if d["main_contact"] and d["main_contact"]["id"] == 1)
    assert sorted(d["id"] for d in detail["deals"]) == expected
    assert len(expected) >= 2


def test_update_changes_only_the_fields_sent(client):
    org = created(client.post("/api/organizations", json={"name": "Harbor & Pine Logistics"}))
    contact = add(client, email="maria@harborpine.example", organization_id=org["id"])
    updated = ok(client.patch(f"/api/contacts/{contact['id']}", json={"status": "qualified"}))
    assert (updated["status"], updated["email"], updated["organization"]["id"]) == ("qualified", "maria@harborpine.example", org["id"])
    unlinked = ok(client.patch(f"/api/contacts/{contact['id']}", json={"organization_id": None}))
    assert unlinked["organization"] is None
    assert unlinked["status"] == "qualified"


@pytest.mark.parametrize("body", [{"name": None}, {"status": None}, {"status": "vip"}])
def test_required_fields_cannot_be_removed(client, body):
    contact = add(client)
    assert client.patch(f"/api/contacts/{contact['id']}", json=body).status_code == 422
    assert ok(client.get(f"/api/contacts/{contact['id']}"))["status"] == "lead"


def test_linking_to_an_organization_that_doesnt_exist_changes_nothing(client):
    contact = add(client, job_title="Owner")
    response = client.patch(f"/api/contacts/{contact['id']}", json={"organization_id": 999, "job_title": "Founder"})
    assert field_error(response, "organization_id") == "Organization not found"
    assert ok(client.get(f"/api/contacts/{contact['id']}"))["job_title"] == "Owner"


@pytest.mark.parametrize(
    "method, path",
    [("get", "/api/contacts/999"), ("patch", "/api/contacts/999"), ("delete", "/api/contacts/999"),
     ("get", "/api/contacts/999/impact"), ("get", "/api/contacts/999/timeline")],
)
def test_unknown_ids_are_404(client, method, path):
    kwargs = {"json": {"name": "X"}} if method == "patch" else {}
    response = getattr(client, method)(path, **kwargs)
    assert response.status_code == 404
    assert response.json() == {"detail": "Contact 999 not found"}


@pytest.mark.req("C-6")
def test_impact_counts_what_delete_then_does(seeded_client):
    deals_before = ok(seeded_client.get("/api/deals"))
    timeline = ok(seeded_client.get("/api/contacts/1/timeline"))
    impact = ok(seeded_client.get("/api/contacts/1/impact"))
    own = [a for a in timeline if a["contact"] and a["contact"]["id"] == 1]
    led = [d for d in deals_before if d["main_contact"] and d["main_contact"]["id"] == 1]
    assert impact == {"activities": len(own), "deals": len(led)}
    assert impact["activities"] > 0 and impact["deals"] > 0

    assert seeded_client.delete("/api/contacts/1").status_code == 204
    assert seeded_client.get("/api/contacts/1").status_code == 404
    deals_after = {d["id"]: d for d in ok(seeded_client.get("/api/deals"))}
    assert len(deals_after) == len(deals_before)
    assert all(deals_after[d["id"]]["main_contact"] is None for d in led)
    # Their own activities are gone; those logged only on their deals stay on the deals.
    remaining = [a["id"] for d in led for a in ok(seeded_client.get(f"/api/deals/{d['id']}/timeline"))]
    assert not set(remaining) & {a["id"] for a in own}
    assert all(a["deal"] and a["deal"]["id"] in {d["id"] for d in led} for a in timeline if a["id"] in remaining)
