"""Today and now, from one place so tests can fix them with ACCOUNTABLE_TODAY."""

from datetime import UTC, date, datetime, time

from accountable.config import get_settings


def today() -> date:
    fixed = get_settings().today
    return fixed if fixed else date.today()


def now() -> datetime:
    """The current moment in UTC. A fixed day is noon UTC, so every call agrees."""
    fixed = get_settings().today
    if fixed:
        return datetime.combine(fixed, time(12, 0), tzinfo=UTC)
    return datetime.now(UTC)
