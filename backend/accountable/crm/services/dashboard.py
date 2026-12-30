"""The dashboard's figures (D-1 to D-9, R-7 to R-9), computed with SQL aggregates."""

from datetime import date

from sqlalchemy import Connection, case, extract, func, select, union_all

from accountable import clock
from accountable.crm import rules
from accountable.crm.schemas import (
    Dashboard,
    FollowUps,
    Funnel,
    FunnelStep,
    Kpis,
    Lost,
    MonthWon,
    OpenStage,
)
from accountable.crm.services import activities as activity_service
from accountable.crm.tables import activities, deal_stage_events, deals

RECENT_ACTIVITY = 10


def dashboard(conn: Connection, months: int) -> Dashboard:
    today = clock.today()
    monthly = _monthly(conn, today, months)
    lost = _lost(conn)
    return Dashboard(
        months=months,
        kpis=_kpis(conn, today, monthly),
        open_by_stage=_open_by_stage(conn),
        monthly=monthly,
        funnel=_funnel(conn, lost.count),
        lost=lost,
        follow_ups=_follow_ups(conn, today),
        recent_activity=activity_service.list_activities(conn, limit=RECENT_ACTIVITY),
    )


def _total(expression):
    return func.coalesce(func.sum(expression), 0)


def _kpis(conn: Connection, today: date, monthly: list[MonthWon]) -> Kpis:
    """The open pipeline (R-7), its late deals (R-5) and expected revenue (R-2), and what was won in the range."""
    late = case((deals.c.close_date < today, 1), else_=0)
    row = conn.execute(
        select(
            _total(deals.c.value).label("value"),
            func.count().label("deal_count"),
            _total(late).label("late"),
            _total(deals.c.value * deals.c.probability).label("weighted"),
        ).where(deals.c.stage.in_(rules.OPEN_STAGE_KEYS))
    ).one()
    return Kpis(
        open_value=row.value,
        open_count=row.deal_count,
        late_count=row.late,
        # R-2: summed in whole dollars times percent, rounded once at the end, half up.
        expected_revenue=(row.weighted + 50) // 100,
        revenue_won=sum(month.revenue_won for month in monthly),
        deals_won=sum(month.deals_won for month in monthly),
    )


def _open_by_stage(conn: Connection) -> list[OpenStage]:
    query = (
        select(deals.c.stage, _total(deals.c.value).label("value"), func.count().label("deal_count"))
        .where(deals.c.stage.in_(rules.OPEN_STAGE_KEYS))
        .group_by(deals.c.stage)
    )
    found = {row.stage: (row.value, row.deal_count) for row in conn.execute(query)}
    result = []
    for stage in rules.OPEN_STAGE_KEYS:
        value, count = found.get(stage, (0, 0))
        result.append(OpenStage(stage=stage, value=value, count=count))
    return result


def _month_start(today: date, months_back: int) -> date:
    index = today.year * 12 + today.month - 1 - months_back
    return date(index // 12, index % 12 + 1, 1)


def _monthly(conn: Connection, today: date, months: int) -> list[MonthWon]:
    """Won deals by the year and month of their close date (R-8): the current month and the months
    before it, oldest first, with empty months as zero."""
    starts = [_month_start(today, back) for back in range(months - 1, -1, -1)]
    year = extract("year", deals.c.close_date)
    month = extract("month", deals.c.close_date)
    query = (
        select(
            year.label("year"), month.label("month"), func.count().label("deal_count"), _total(deals.c.value).label("value")
        )
        .where(deals.c.stage == "won", deals.c.close_date >= starts[0], deals.c.close_date < _month_start(today, -1))
        .group_by(year, month)
    )
    found = {(row.year, row.month): row for row in conn.execute(query)}
    result = []
    for start in starts:
        row = found.get((start.year, start.month))
        result.append(
            MonthWon(
                month=f"{start.year:04d}-{start.month:02d}",
                deals_won=row.deal_count if row else 0,
                revenue_won=row.value if row else 0,
            )
        )
    return result


def _step_index(stage):
    """A stage's place among the funnel's steps: New 0 to Won 4. Lost is not a step."""
    return case({key: index for index, key in enumerate(rules.FUNNEL_STEPS)}, value=stage, else_=-1)


def _funnel(conn: Connection, lost_count: int) -> Funnel:
    """Every deal ever created counts for each step it reached (R-9): the furthest open stage in its
    stage events or its current stage, and Won when it is won now. Timeline entries play no part."""
    seen = union_all(
        select(deal_stage_events.c.deal_id, deal_stage_events.c.to_stage.label("stage")).where(
            deal_stage_events.c.to_stage.in_(rules.OPEN_STAGE_KEYS)
        ),
        select(deals.c.id.label("deal_id"), deals.c.stage.label("stage")),
    ).subquery()
    furthest = (
        select(seen.c.deal_id, func.max(_step_index(seen.c.stage)).label("step")).group_by(seen.c.deal_id).subquery()
    )
    columns = []
    for index in range(len(rules.FUNNEL_STEPS)):
        reached = furthest.c.step >= index
        columns.append(_total(case((reached, deals.c.value), else_=0)))
        columns.append(_total(case((reached, 1), else_=0)))
    row = conn.execute(select(*columns).select_from(furthest.join(deals, deals.c.id == furthest.c.deal_id))).one()

    steps: list[FunnelStep] = []
    for index, stage in enumerate(rules.FUNNEL_STEPS):
        value, count = row[index * 2], row[index * 2 + 1]
        previous = steps[-1].value if steps else 0
        steps.append(FunnelStep(stage=stage, value=value, count=count, share=value / previous if previous else None))

    won_count = steps[-1].count
    closed = won_count + lost_count
    return Funnel(steps=steps, win_rate=won_count / closed if closed else None, won_count=won_count, lost_count=lost_count)


def _lost(conn: Connection) -> Lost:
    row = conn.execute(
        select(func.count().label("deal_count"), _total(deals.c.value).label("value")).where(deals.c.stage == "lost")
    ).one()
    return Lost(count=row.deal_count, value=row.value)


def _follow_ups(conn: Connection, today: date) -> FollowUps:
    """Every follow-up not done, grouped by R-6, soonest first."""
    open_follow_ups = activity_service.list_activities(
        conn,
        activities.c.follow_up_date.is_not(None),
        activities.c.follow_up_done.is_(False),
        order=activity_service.SOONEST_FOLLOW_UP_FIRST,
    )
    groups: dict[str, list] = {"overdue": [], "today": [], "upcoming": []}
    for activity in open_follow_ups:
        groups[activity.follow_up_state].append(activity)
    return FollowUps(**groups)
