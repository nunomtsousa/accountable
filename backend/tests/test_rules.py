from datetime import date, timedelta

import pytest

from accountable.crm import rules

TODAY = date(2026, 12, 29)
YESTERDAY = TODAY - timedelta(days=1)
TOMORROW = TODAY + timedelta(days=1)


@pytest.mark.req("R-1")
def test_default_probability_by_stage():
    assert {s: rules.default_probability(s) for s in rules.STAGE_KEYS} == {
        "new": 10, "qualified": 25, "proposal": 50, "negotiation": 75, "won": 100, "lost": 0,
    }


@pytest.mark.req("R-1")
def test_meta_gives_today_the_stages_statuses_and_activity_types(client, today):
    meta = client.get("/api/meta").json()
    assert meta["today"] == today.isoformat()
    assert [(s["key"], s["label"], s["default_probability"], s["is_open"]) for s in meta["stages"]] == [
        ("new", "New", 10, True),
        ("qualified", "Qualified", 25, True),
        ("proposal", "Proposal", 50, True),
        ("negotiation", "Negotiation", 75, True),
        ("won", "Won", 100, False),
        ("lost", "Lost", 0, False),
    ]
    assert meta["statuses"] == [
        {"key": "lead", "label": "Lead"}, {"key": "qualified", "label": "Qualified"}, {"key": "customer", "label": "Customer"},
    ]
    assert meta["activity_types"] == [
        {"key": "note", "label": "Note"}, {"key": "call", "label": "Call"}, {"key": "email", "label": "Email"},
    ]


@pytest.mark.req("R-2")
def test_expected_revenue_of_one_deal():
    assert rules.expected_revenue([(25_000, 25)]) == 6_250
    assert rules.expected_revenue([(48_000, 0)]) == 0
    assert rules.expected_revenue([]) == 0


@pytest.mark.req("R-2")
def test_expected_revenue_is_summed_then_rounded_once():
    # Each is $0.50; rounding each first would give $2, rounding the sum gives $1.
    assert rules.expected_revenue([(1, 50), (1, 50)]) == 1
    # 3 x $3.33 = $9.99 rounds to $10, where rounding each first would give $9.
    assert rules.expected_revenue([(333, 1)] * 3) == 10


@pytest.mark.req("R-2")
def test_expected_revenue_rounds_half_up():
    assert rules.expected_revenue([(1, 50)]) == 1
    assert rules.expected_revenue([(1, 49)]) == 0
    assert rules.expected_revenue([(3, 50)]) == 2  # $1.50
    assert rules.expected_revenue([(5, 50)]) == 3  # $2.50 rounds up, where Python's round() would give 2


@pytest.mark.req("R-5")
@pytest.mark.parametrize("stage", rules.OPEN_STAGE_KEYS)
def test_an_open_deal_is_late_only_when_its_date_is_before_today(stage):
    assert rules.is_late(stage, YESTERDAY, TODAY)
    assert not rules.is_late(stage, TODAY, TODAY)
    assert not rules.is_late(stage, TOMORROW, TODAY)
    assert rules.days_late(stage, YESTERDAY, TODAY) == 1
    assert rules.days_late(stage, TODAY - timedelta(days=11), TODAY) == 11
    assert rules.days_late(stage, TODAY, TODAY) == 0
    assert rules.days_late(stage, TOMORROW, TODAY) == 0


@pytest.mark.req("R-5")
@pytest.mark.parametrize("stage", ["won", "lost"])
def test_a_closed_deal_is_never_late(stage):
    assert not rules.is_late(stage, TODAY - timedelta(days=40), TODAY)
    assert rules.days_late(stage, TODAY - timedelta(days=40), TODAY) == 0


@pytest.mark.req("R-5")
def test_a_deal_with_no_close_date_is_never_late():
    assert not rules.is_late("proposal", None, TODAY)
    assert rules.days_late("proposal", None, TODAY) == 0


@pytest.mark.req("R-6")
def test_follow_up_state_at_yesterday_today_and_tomorrow():
    assert rules.follow_up_state(YESTERDAY, False, TODAY) == "overdue"
    assert rules.follow_up_state(TODAY, False, TODAY) == "today"
    assert rules.follow_up_state(TOMORROW, False, TODAY) == "upcoming"


@pytest.mark.req("R-6")
@pytest.mark.parametrize("day", [YESTERDAY, TODAY, TOMORROW])
def test_a_done_follow_up_is_never_overdue(day):
    assert rules.follow_up_state(day, True, TODAY) == "done"


@pytest.mark.req("R-6")
def test_no_follow_up_has_no_state():
    assert rules.follow_up_state(None, False, TODAY) is None


@pytest.mark.req("R-9")
def test_a_won_deal_reaches_every_step():
    for path in (["won"], ["new", "won"], ["negotiation", "won"]):
        assert all(rules.reaches(path, step) for step in rules.FUNNEL_STEPS)


@pytest.mark.req("R-9")
def test_a_lost_deal_reaches_the_furthest_open_stage_it_was_in():
    path = ["qualified", "proposal", "lost"]
    assert [rules.reaches(path, step) for step in rules.FUNNEL_STEPS] == [True, True, True, False, False]
    assert not any(rules.reaches(["lost"], step) for step in rules.FUNNEL_STEPS)


@pytest.mark.req("R-9")
def test_a_deal_created_at_qualified_has_reached_new_too():
    assert [rules.reaches(["qualified"], step) for step in rules.FUNNEL_STEPS] == [True, True, False, False, False]


@pytest.mark.req("R-9")
def test_a_deal_that_moved_back_still_reached_its_furthest_stage():
    path = ["new", "negotiation", "qualified"]
    assert [rules.reaches(path, step) for step in rules.FUNNEL_STEPS] == [True, True, True, True, False]
