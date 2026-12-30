"""Moving a card (P-3, R-11), checked against the worked examples the frontend's tests share."""

import json
from datetime import date

import pytest
from sqlalchemy import func, insert, select

from accountable.config import REPO_ROOT
from accountable.crm import rules
from accountable.crm.services import deals as deal_service
from accountable.crm.tables import activities, deal_stage_events, deals
from tests.conftest import ok

pytestmark = pytest.mark.req("P-3", "R-11")

CASES = json.loads((REPO_ROOT / "fixtures" / "move-cases.json").read_text())["cases"]
HAND_SET = 33  # every deal starts with a probability set by hand, so a default is easy to spot


def build(engine, board: dict[str, list[int]]) -> None:
    with engine.begin() as conn:
        for stage, ids in board.items():
            for position, deal_id in enumerate(ids):
                conn.execute(
                    insert(deals).values(
                        id=deal_id, name=f"Deal {deal_id}", stage=stage, position=position, value=1_000 * deal_id,
                        probability=HAND_SET, close_date=None if rules.is_open(stage) else date(2026, 11, 2),
                    )
                )
                conn.execute(insert(deal_stage_events).values(deal_id=deal_id, from_stage=None, to_stage=stage))


def board_of(client) -> dict[str, list[int]]:
    board = {stage: [] for stage in rules.STAGE_KEYS}
    for deal in sorted(ok(client.get("/api/deals")), key=lambda d: d["position"]):
        board[deal["stage"]].append(deal["id"])
    return board


def places(client) -> dict[int, tuple[str, int]]:
    return {d["id"]: (d["stage"], d["position"]) for d in ok(client.get("/api/deals"))}


def history(engine, deal_id: int) -> tuple[int, int]:
    with engine.connect() as conn:
        events = conn.scalar(select(func.count()).select_from(deal_stage_events).where(deal_stage_events.c.deal_id == deal_id))
        entries = conn.scalar(select(func.count()).select_from(activities).where(activities.c.deal_id == deal_id))
    return events, entries


def assert_no_gaps(client):
    listed = ok(client.get("/api/deals"))
    for stage in rules.STAGE_KEYS:
        positions = sorted(d["position"] for d in listed if d["stage"] == stage)
        assert positions == list(range(len(positions))), stage


@pytest.mark.parametrize("case", CASES, ids=[c["name"] for c in CASES])
def test_the_shared_move_cases(client, engine, case):
    build(engine, case["before"])
    before = places(client)
    move = case["move"]
    old_stage = before[move["id"]][0]

    reply = ok(client.post(f"/api/deals/{move['id']}/move", json={"stage": move["stage"], "index": move["index"]}))

    assert board_of(client) == {stage: case["after"].get(stage, []) for stage in rules.STAGE_KEYS}
    assert_no_gaps(client)
    after = places(client)
    changed = {id for id in after if after[id] != before[id]}
    assert {d["id"] for d in reply} == changed
    assert all((d["stage"], d["position"]) == after[d["id"]] for d in reply)
    if case["after"] == case["before"]:
        assert reply == []

    moved = ok(client.get(f"/api/deals/{move['id']}"))
    events, entries = history(engine, move["id"])
    if case["stageChanged"]:
        assert moved["probability"] == rules.default_probability(move["stage"])
        assert (events, entries) == (2, 1)
        timeline = ok(client.get(f"/api/deals/{move['id']}/timeline"))
        label = rules.stage_label
        assert timeline[0]["description"] == f"Moved from {label(old_stage)} to {label(move['stage'])}"
    else:
        assert moved["probability"] == HAND_SET
        assert (events, entries) == (1, 0)


def test_a_move_to_won_or_lost_sets_the_close_date_to_today(client, engine, today):
    build(engine, {"proposal": [1, 2], "won": [3]})
    ok(client.post("/api/deals/1/move", json={"stage": "won", "index": 1}))
    ok(client.post("/api/deals/2/move", json={"stage": "lost", "index": 0}))
    won, lost = ok(client.get("/api/deals/1")), ok(client.get("/api/deals/2"))
    assert (won["stage"], won["probability"], won["close_date"]) == ("won", 100, today.isoformat())
    assert (lost["stage"], lost["probability"], lost["close_date"]) == ("lost", 0, today.isoformat())


def test_a_move_back_to_an_open_stage_keeps_the_close_date(client, engine):
    build(engine, {"won": [1]})
    back = ok(client.post("/api/deals/1/move", json={"stage": "negotiation", "index": 0}))[0]
    assert (back["stage"], back["probability"], back["close_date"]) == ("negotiation", 75, "2026-11-02")


def test_the_reply_carries_whole_deals(client, engine):
    build(engine, {"new": [1, 2]})
    reply = ok(client.post("/api/deals/2/move", json={"stage": "new", "index": 0}))
    assert reply == [ok(client.get("/api/deals/2")), ok(client.get("/api/deals/1"))]


def test_a_move_on_the_sample_data_stays_after_a_reload(seeded_client):
    proposal = [d["id"] for d in ok(seeded_client.get("/api/deals")) if d["stage"] == "proposal"]
    ok(seeded_client.post(f"/api/deals/{proposal[-1]}/move", json={"stage": "proposal", "index": 0}))
    ok(seeded_client.post(f"/api/deals/{proposal[0]}/move", json={"stage": "negotiation", "index": 1}))
    board = board_of(seeded_client)
    assert board["proposal"] == [proposal[-1], *proposal[1:-1]]
    assert board["negotiation"][1] == proposal[0]
    assert_no_gaps(seeded_client)


@pytest.mark.parametrize(
    "deal_id, body, status",
    [
        (99, {"stage": "qualified", "index": 0}, 404),
        (1, {"stage": "pending", "index": 0}, 422),
        (1, {"stage": "qualified", "index": -1}, 422),
        (1, {"stage": "qualified"}, 422),
        (1, {"index": 0}, 422),
    ],
)
def test_a_failed_move_changes_nothing(client, engine, deal_id, body, status):
    build(engine, CASES[0]["before"])
    before = places(client)
    response = client.post(f"/api/deals/{deal_id}/move", json=body)
    assert response.status_code == status
    if status == 404:
        assert response.json() == {"detail": "Deal 99 not found"}
    assert places(client) == before
    assert history(engine, 1) == (1, 0)


def test_a_move_that_fails_part_way_is_rolled_back(client, engine, monkeypatch):
    build(engine, CASES[0]["before"])
    before = places(client)

    def fail(*_args):
        raise RuntimeError("disk full")

    monkeypatch.setattr(deal_service, "_record_stage_change", fail)
    with pytest.raises(RuntimeError):
        client.post("/api/deals/1/move", json={"stage": "qualified", "index": 0})
    assert places(client) == before
    assert ok(client.get("/api/deals/1"))["probability"] == HAND_SET
