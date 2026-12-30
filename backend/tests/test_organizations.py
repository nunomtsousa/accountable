import pytest

from tests.conftest import created, field_error, ok

pytestmark = pytest.mark.req("O-1")


def add(client, **body):
    return created(client.post("/api/organizations", json={"name": "Harbor & Pine Logistics", **body}))


def test_create_and_read(client):
    org = add(client, website="https://harborpine.example", industry="Logistics", notes="Two depots.")
    assert org["id"] > 0
    assert (org["name"], org["website"], org["industry"], org["notes"]) == (
        "Harbor & Pine Logistics", "https://harborpine.example", "Logistics", "Two depots.",
    )
    assert (org["contact_count"], org["deal_count"]) == (0, 0)
    assert org["created_at"].endswith("Z")

    detail = ok(client.get(f"/api/organizations/{org['id']}"))
    assert (detail["contacts"], detail["deals"]) == ([], [])
    assert {k: detail[k] for k in org} == org


def test_only_the_name_is_required_and_blank_text_is_stored_as_none(client):
    org = add(client, name="  Larkspur Software  ", website="", industry="   ")
    assert (org["name"], org["website"], org["industry"], org["notes"]) == ("Larkspur Software", None, None, None)


@pytest.mark.parametrize("body", [{}, {"name": ""}, {"name": "   "}, {"name": None}])
def test_a_name_is_required(client, body):
    field_error(client.post("/api/organizations", json=body), "name")


def test_unknown_fields_are_refused(client):
    field_error(client.post("/api/organizations", json={"name": "Larkspur", "colour": "green"}), "colour")


def test_the_list_is_by_name_with_contact_and_deal_counts(client):
    zeta = add(client, name="zeta Works")
    alpha = add(client, name="Alpha Co")
    for name in ("Ann", "Ben"):
        created(client.post("/api/contacts", json={"name": name, "organization_id": zeta["id"]}))
    created(client.post("/api/deals", json={"name": "Deal", "organization_id": zeta["id"]}))
    listed = ok(client.get("/api/organizations"))
    assert [(o["name"], o["contact_count"], o["deal_count"]) for o in listed] == [("Alpha Co", 0, 0), ("zeta Works", 2, 1)]
    assert listed[0]["id"] == alpha["id"]


def test_the_page_has_its_contacts_and_deals(seeded_client):
    detail = ok(seeded_client.get("/api/organizations/1"))
    assert detail["name"] == "Harbor & Pine Logistics"
    assert len(detail["contacts"]) == detail["contact_count"] == 2
    assert len(detail["deals"]) == detail["deal_count"]
    assert all(c["organization"] == {"id": 1, "name": "Harbor & Pine Logistics"} for c in detail["contacts"])
    assert all(d["organization"]["id"] == 1 for d in detail["deals"])


def test_update_changes_only_the_fields_sent(client):
    org = add(client, website="https://harborpine.example", industry="Logistics", notes="Two depots.")
    updated = ok(client.patch(f"/api/organizations/{org['id']}", json={"industry": "Freight"}))
    assert (updated["name"], updated["website"], updated["industry"], updated["notes"]) == (
        "Harbor & Pine Logistics", "https://harborpine.example", "Freight", "Two depots.",
    )
    cleared = ok(client.patch(f"/api/organizations/{org['id']}", json={"website": None, "notes": ""}))
    assert (cleared["website"], cleared["notes"], cleared["industry"]) == (None, None, "Freight")
    assert ok(client.patch(f"/api/organizations/{org['id']}", json={}))["industry"] == "Freight"


@pytest.mark.parametrize("name", [None, "", "  "])
def test_the_name_cannot_be_removed(client, name):
    org = add(client)
    response = client.patch(f"/api/organizations/{org['id']}", json={"name": name})
    assert response.status_code == 422
    assert ok(client.get(f"/api/organizations/{org['id']}"))["name"] == "Harbor & Pine Logistics"


@pytest.mark.parametrize(
    "method, path",
    [("get", "/api/organizations/999"), ("patch", "/api/organizations/999"), ("delete", "/api/organizations/999"),
     ("get", "/api/organizations/999/impact")],
)
def test_unknown_ids_are_404(client, method, path):
    kwargs = {"json": {"name": "X"}} if method == "patch" else {}
    response = getattr(client, method)(path, **kwargs)
    assert response.status_code == 404
    assert response.json() == {"detail": "Organization 999 not found"}


@pytest.mark.req("O-4")
def test_impact_counts_what_delete_then_does(seeded_client):
    before_contacts = ok(seeded_client.get("/api/contacts"))
    before_deals = ok(seeded_client.get("/api/deals"))
    impact = ok(seeded_client.get("/api/organizations/1/impact"))
    assert impact == {
        "contacts": sum(1 for c in before_contacts if c["organization"] and c["organization"]["id"] == 1),
        "deals": sum(1 for d in before_deals if d["organization"] and d["organization"]["id"] == 1),
    }
    assert impact["contacts"] > 0 and impact["deals"] > 0

    assert seeded_client.delete("/api/organizations/1").status_code == 204
    assert seeded_client.get("/api/organizations/1").status_code == 404
    after_contacts = {c["id"]: c for c in ok(seeded_client.get("/api/contacts"))}
    after_deals = {d["id"]: d for d in ok(seeded_client.get("/api/deals"))}
    assert len(after_contacts) == len(before_contacts) and len(after_deals) == len(before_deals)
    unlinked_contacts = [c for c in before_contacts if c["organization"] and c["organization"]["id"] == 1]
    unlinked_deals = [d for d in before_deals if d["organization"] and d["organization"]["id"] == 1]
    assert all(after_contacts[c["id"]]["organization"] is None for c in unlinked_contacts)
    assert all(after_deals[d["id"]]["organization"] is None for d in unlinked_deals)
    assert len(unlinked_contacts) == impact["contacts"] and len(unlinked_deals) == impact["deals"]
