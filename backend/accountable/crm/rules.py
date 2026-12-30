"""The CRM's rules as pure functions (spec 2.8). Nothing here touches the database."""

from collections.abc import Iterable
from dataclasses import dataclass
from datetime import date


@dataclass(frozen=True)
class Stage:
    key: str
    label: str
    default_probability: int
    is_open: bool


STAGES: tuple[Stage, ...] = (
    Stage("new", "New", 10, True),
    Stage("qualified", "Qualified", 25, True),
    Stage("proposal", "Proposal", 50, True),
    Stage("negotiation", "Negotiation", 75, True),
    Stage("won", "Won", 100, False),
    Stage("lost", "Lost", 0, False),
)
STAGE_KEYS: tuple[str, ...] = tuple(s.key for s in STAGES)
OPEN_STAGE_KEYS: tuple[str, ...] = tuple(s.key for s in STAGES if s.is_open)
STAGE_BY_KEY: dict[str, Stage] = {s.key: s for s in STAGES}

# The funnel's steps: the four open stages, then Won. Lost is not a step.
FUNNEL_STEPS: tuple[str, ...] = (*OPEN_STAGE_KEYS, "won")

STATUSES: tuple[str, ...] = ("lead", "qualified", "customer")
ACTIVITY_TYPES: tuple[str, ...] = ("note", "call", "email")
ACTIVITY_SOURCES: tuple[str, ...] = ("user", "stage_change")


def stage_label(key: str) -> str:
    return STAGE_BY_KEY[key].label


def default_probability(stage: str) -> int:
    """R-1."""
    return STAGE_BY_KEY[stage].default_probability


def is_open(stage: str) -> bool:
    """R-7: the open pipeline is New, Qualified, Proposal and Negotiation."""
    return STAGE_BY_KEY[stage].is_open


def expected_revenue(deals: Iterable[tuple[int, int]]) -> int:
    """R-2: the sum of value times probability for each (value, probability), rounded once, half up."""
    total = sum(value * probability for value, probability in deals)
    return (total + 50) // 100


def is_late(stage: str, close_date: date | None, today: date) -> bool:
    """R-5: open, has a close date, and that date is before today."""
    return is_open(stage) and close_date is not None and close_date < today


def days_late(stage: str, close_date: date | None, today: date) -> int:
    return (today - close_date).days if is_late(stage, close_date, today) and close_date else 0


def follow_up_state(follow_up_date: date | None, done: bool, today: date) -> str | None:
    """R-6. None when there is no follow-up. A done follow-up is never overdue."""
    if follow_up_date is None:
        return None
    if done:
        return "done"
    if follow_up_date < today:
        return "overdue"
    if follow_up_date == today:
        return "today"
    return "upcoming"


def furthest_step(stages_seen: Iterable[str]) -> int:
    """Index in FUNNEL_STEPS of the furthest step among the stages a deal has been in, or -1 for none."""
    furthest = -1
    for stage in stages_seen:
        if stage in FUNNEL_STEPS:
            furthest = max(furthest, FUNNEL_STEPS.index(stage))
    return furthest


def reaches(stages_seen: Iterable[str], step: str) -> bool:
    """R-9: a deal reaches a step if it is now, or ever was, at that step or any later one."""
    return furthest_step(stages_seen) >= FUNNEL_STEPS.index(step)
