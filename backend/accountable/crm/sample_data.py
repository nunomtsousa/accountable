"""The sample data (spec 3.8): fictional, realistic, generated from today with a fixed random seed.

`build()` is pure and returns rows; `insert()` writes them in one go. The same day always gives the
same data, and the late, overdue and unlinked cases always exist because every date is an offset
from today.
"""

import calendar
import random
from dataclasses import dataclass, field
from datetime import UTC, date, datetime, time, timedelta

from sqlalchemy import Connection, insert

from accountable import clock
from accountable.crm.rules import default_probability, stage_label
from accountable.crm.tables import activities, contacts, deal_stage_events, deals, organizations

SEED = 20261229

# name, industry, website, notes
ORGANIZATIONS = [
    ("Harbor & Pine Logistics", "Logistics", "harborpine.example", "Regional freight carrier with two depots. Buys through Daniel's procurement team."),
    ("Larkspur Software", "Software", "larkspur.example", None),
    ("Meridian Health Partners", "Healthcare", "meridianhealth.example", "Group of six outpatient clinics. Security review is needed for anything touching patient data."),
    ("Copperline Construction", "Construction", "copperline.example", None),
    ("Saltmarsh Provisions", "Food and drink", "saltmarsh.example", None),
    ("Northgate Academy", "Education", "northgate.example", "Independent school. Budgets are set in March."),
    ("Ironwood Manufacturing", "Manufacturing", "ironwood.example", None),
    ("Whitlock & Reyes Advisory", "Professional services", "whitlockreyes.example", None),
    ("Brightside Retail Group", "Retail", "brightside.example", None),
    ("Tidewater Energy Co-op", "Energy", "tidewater.example", None),
]

# name, job title, organization number (1 to 10, or None), status
CONTACTS = [
    ("Maria Santos", "Operations manager", 1, "customer"),
    ("Daniel Okafor", "Head of procurement", 1, "qualified"),
    ("Priya Raman", "Chief technology officer", 2, "customer"),
    ("Tom Becker", "Product lead", 2, "lead"),
    ("Elena Vasquez", "Clinical director", 3, "customer"),
    ("Marcus Hall", "IT manager", 3, "qualified"),
    ("Grace Liu", "Site director", 4, "customer"),
    ("Owen Pritchard", "Estimator", 4, "lead"),
    ("Sofia Marchetti", "Owner", 5, "customer"),
    ("James Whitaker", "Buyer", 5, "lead"),
    ("Amara Nwosu", "Principal", 6, "qualified"),
    ("Henry Doyle", "Business manager", 6, "lead"),
    ("Lars Eriksen", "Plant manager", 7, "customer"),
    ("Nadia Haddad", "Finance director", 7, "qualified"),
    ("Colin Reyes", "Partner", 8, "customer"),
    ("Isabel Whitlock", "Partner", 8, "qualified"),
    ("Kenji Watanabe", "Head of ecommerce", 9, "lead"),
    ("Rachel Adams", "Store operations lead", 9, "qualified"),
    ("Yusuf Karim", "General manager", 10, "customer"),
    ("Hannah Cole", "Projects engineer", 10, "lead"),
    ("Victor Alvarez", "Independent consultant", None, "lead"),
    ("Fiona McLeod", "Founder", None, "qualified"),
    ("Ben Tanaka", "Freelance designer", None, "lead"),
    ("Chloe Dupont", "Operations analyst", 3, "qualified"),
    ("Dev Patel", "Maintenance supervisor", 7, "lead"),
]

# key, name, organization number, contact number, stage, value, probability (None: the stage's usual),
# close date as days from today (open deals) or months back (won deals), path of stages, days ago it
# entered its current stage (open deals).
# Won deals: ("won", months_back). Lost deals: ("lost", days_ago_closed).
DEALS = [
    # New
    ("N1", "Fleet telematics pilot", 1, 2, "new", 18_000, None, 45, ["new"], 3),
    ("N2", "Patient portal discovery", 3, 6, "new", 12_000, None, 60, ["new"], 6),
    ("N3", "Warehouse racking survey", None, 21, "new", 6_500, None, 30, ["new"], 2),
    ("N4", "Seasonal pop-up fit-out", 9, None, "new", 37_000, None, 75, ["new"], 9),
    # Qualified
    ("Q1", "Annual route planning licence", 1, 1, "qualified", 48_000, None, 20, ["new", "qualified"], 5),
    ("Q2", "Curriculum platform pilot", 6, 11, "qualified", 29_000, 35, 50, ["qualified"], 12),
    ("Q3", "Cold store refrigeration upgrade", 5, 9, "qualified", 84_000, None, 90, ["qualified"], 8),
    ("Q4", "Quarterly advisory retainer", 8, 16, "qualified", 22_000, None, -9, ["qualified"], 30),
    # Proposal
    ("P1", "Process control dashboards", 7, 14, "proposal", 72_500, None, 25, ["qualified", "proposal"], 7),
    ("P2", "Clinic scheduling rollout", 3, 5, "proposal", 95_000, None, 40, ["new", "qualified", "proposal"], 4),
    ("P3", "Site safety training programme", 4, 7, "proposal", 34_000, 40, -4, ["qualified", "proposal"], 26),
    ("P4", "Store analytics subscription", 9, 18, "proposal", 41_000, None, 65, ["proposal"], 10),
    # Negotiation
    ("G1", "Grid monitoring contract", 10, 19, "negotiation", 140_000, 85, 15, ["qualified", "proposal", "negotiation"], 6),
    ("G2", "Regional distribution software", 1, 1, "negotiation", 64_000, None, -11, ["proposal", "negotiation"], 21),
    ("G3", "Platform migration support", 2, 3, "negotiation", 52_000, None, 35, ["negotiation"], 11),
    # Won, in each of the last six months (two in the current one's neighbour months)
    ("W1", "Predictive maintenance pilot", 7, 13, "won", 58_000, None, 0, ["negotiation", "won"], 0),
    ("W2", "Dispatch app integration", 1, 1, "won", 45_000, None, 1, ["proposal", "negotiation", "won"], 0),
    ("W3", "Cloud cost review", 2, 3, "won", 19_500, None, 1, ["won"], 0),
    ("W4", "Imaging records archive", 3, None, "won", 88_000, None, 2, ["negotiation", "won"], 0),
    ("W5", "Menu costing tool", 5, 9, "won", 14_000, None, 3, ["won"], 0),
    ("W6", "Bid management system", 4, 7, "won", 76_000, None, 4, ["negotiation", "won"], 0),
    ("W7", "Tax planning workshop series", 8, 15, "won", 31_000, None, 5, ["negotiation", "won"], 0),
    ("W8", "Brand refresh retainer", None, 23, "won", 11_000, None, 5, ["won"], 0),
    # Won, seven to eleven months ago
    ("W9", "Learning analytics licence", 6, 11, "won", 27_000, None, 7, ["won"], 0),
    ("W10", "Metering software", 10, 19, "won", 63_000, None, 9, ["negotiation", "won"], 0),
    ("W11", "Schedule optimisation", 2, None, "won", 38_000, None, 11, ["won"], 0),
    # Lost, each after reaching a different stage
    ("L1", "Customer loyalty app", 9, 17, "lost", 46_000, None, 18, ["new", "lost"], 0),
    ("L2", "Hospital wayfinding signage", 3, 6, "lost", 27_000, None, 33, ["qualified", "lost"], 0),
    ("L3", "Subcontractor portal", 4, 8, "lost", 54_000, None, 52, ["qualified", "proposal", "lost"], 0),
    ("L4", "Safety compliance suite", 7, 14, "lost", 92_000, None, 24, ["proposal", "negotiation", "lost"], 0),
]

# kind, description, contact number (or None), deal key (or None), days ago, follow-up (days from today, done)
ACTIVITIES = [
    ("call", "Walked through the licence tiers. Maria wants a cost comparison for two sites.", 1, "Q1", 3, (2, False)),
    ("email", "Sent the revised proposal with the phased rollout and the three-month support option.", 14, "P1", 7, None),
    ("note", "Nadia confirmed finance can approve up to $75,000 without the board.", 14, "P1", 6, None),
    ("call", "Intro call. They run manual route sheets and lose about a day a week to rework.", 2, "N1", 3, None),
    ("email", "Asked Daniel for the depot list so the pilot can be scoped properly.", 2, "N1", 2, (14, False)),
    ("call", "Marcus asked about hosting. Told him we can stay inside their existing cloud tenancy.", 6, "N2", 6, None),
    ("note", "Survey request came in through the website. Victor wants a quote by the end of the quarter.", 21, "N3", 2, None),
    ("call", "Kenji asked whether the pop-up work could start before the lease is signed. Said we would check.", 17, None, 9, (0, False)),
    ("email", "Sent the case study from the Larkspur migration to Priya before tomorrow's review.", 3, "G3", 11, None),
    ("call", "Redlines on the support schedule are done. Only the response-time clause is left.", None, "G3", 5, None),
    ("note", "Legal needs the data processing addendum before they sign.", None, "G3", 4, None),
    ("email", "Yusuf sent the signed-off scope. Pricing review is with their board on the 14th.", 19, "G1", 6, (0, False)),
    ("call", "Walked the board's questions through with Yusuf. He thinks the sensor count will drop.", 19, "G1", 2, None),
    ("note", "Distribution software contract is stuck on the liability cap. Maria is chasing their lawyer.", None, "G2", 14, None),
    ("email", "Reminded Maria that the quoted price holds until the end of the month.", 1, "G2", 8, (-6, False)),
    ("call", "Isabel said the revised scope is with Colin. No answer yet.", 16, "Q4", 12, (-9, False)),
    ("note", "Retainer scope trimmed to quarterly reviews only. Waiting on sign-off.", None, "Q4", 16, None),
    ("call", "Sofia wants the cold store quote split into two phases so the first fits this year's budget.", 9, "Q3", 8, None),
    ("email", "Sent the phased quote to Sofia.", 9, "Q3", 5, None),
    ("note", "Amara explained that the pilot needs the board's agreement in March.", 11, "Q2", 12, None),
    ("call", "Grace likes the training programme but wants a site visit before committing.", 7, "P3", 26, (-1, False)),
    ("email", "Offered Grace two dates for the site visit.", 7, "P3", 18, None),
    ("note", "Elena's team will test the scheduling rollout in one clinic first.", None, "P2", 4, (5, False)),
    ("call", "Marcus asked for an architecture diagram for the security review.", 6, "P2", 9, None),
    ("email", "Rachel asked for a sample report. Sent the retail template.", 18, "P4", 10, None),
    ("call", "Closing call for the maintenance pilot. Lars signed on the spot.", 13, "W1", 1, None),
    ("note", "Kick-off booked for next month. Lars will nominate two engineers.", 13, "W1", 1, (-5, True)),
    ("email", "Sent the integration notes for the dispatch app to Maria's developers.", 1, "W2", 45, None),
    ("note", "Invoice raised for the imaging archive.", None, "W4", 62, None),
    ("call", "Quarterly check-in. Sofia is happy and thinking about the second restaurant.", 9, "W5", 58, None),
    ("call", "Owen asked about pricing for smaller sites.", 8, None, 27, (-3, False)),
    ("note", "Met Fiona at the trade show. Interested in a small team plan.", 22, None, 20, (9, False)),
    ("email", "Henry wants a proposal for next year's budget round.", 12, None, 33, None),
    ("call", "Colin said the advisory retainer renewal is on track for the new year.", 15, None, 15, None),
    ("note", "Hannah will introduce us to the engineering team after the holidays.", 20, None, 13, None),
    ("email", "Sent Tom the product roadmap summary he asked for.", 4, None, 21, None),
    ("call", "James asked for a sample order. Sent two cases of the tasting range.", 10, None, 41, None),
    ("note", "Ben is doing design work for two other clients and might refer us.", 23, None, 49, None),
    ("email", "Sent Dev the maintenance checklist template.", 25, "P1", 2, (-2, True)),
]

# The two columns of a won deal's close date: the day of the month for each month back.
WON_DAYS = {0: None, 1: 17, 2: 9, 3: 21, 4: 12, 5: 6, 7: 11, 9: 19, 11: 8}
WON_SECOND_DAY = {1: 4, 5: 24}
WON_HOURS = [(9, 15), (10, 40), (11, 5), (13, 30), (14, 20), (15, 45), (16, 10)]


@dataclass
class SampleData:
    organizations: list[dict] = field(default_factory=list)
    contacts: list[dict] = field(default_factory=list)
    deals: list[dict] = field(default_factory=list)
    activities: list[dict] = field(default_factory=list)
    stage_events: list[dict] = field(default_factory=list)


def _month_back(today: date, months: int) -> tuple[int, int]:
    index = today.year * 12 + (today.month - 1) - months
    return index // 12, index % 12 + 1


def _at(day: date, hour: int, minute: int, now: datetime) -> datetime:
    moment = datetime.combine(day, time(hour, minute), tzinfo=UTC)
    return min(moment, now - timedelta(minutes=5))


def build(today: date, now: datetime) -> SampleData:
    rng = random.Random(SEED)
    data = SampleData()

    for number, (name, industry, website, notes) in enumerate(ORGANIZATIONS, start=1):
        created = _at(today - timedelta(days=200 + number * 7), 9, 0, now)
        data.organizations.append(
            dict(id=number, name=name, industry=industry, website=f"https://www.{website}", notes=notes,
                 created_at=created, updated_at=created)
        )

    for number, (name, title, organization, status) in enumerate(CONTACTS, start=1):
        domain = ORGANIZATIONS[organization - 1][2] if organization else "example.net"
        first, last = name.lower().split(" ", 1)
        created = _at(today - timedelta(days=170 - number * 3), 9, 30, now)
        data.contacts.append(
            dict(id=number, name=name, email=f"{first}.{last.replace(' ', '')}@{domain}",
                 phone=f"+1 555 {200 + number * 13 % 700} 01{number * 3 % 100:02d}", job_title=title,
                 organization_id=organization, status=status, created_at=created, updated_at=created)
        )

    deal_ids: dict[str, int] = {}
    columns: dict[str, list[dict]] = {}
    for number, row in enumerate(DEALS, start=1):
        key, name, organization, contact, stage, value, probability, when, path, entered = row
        deal_ids[key] = number

        # When the deal reached its final stage.
        if stage == "won":
            year, month = _month_back(today, when)
            if when == 0:
                final_day = today - timedelta(days=min(2, today.day - 1))
            else:
                days = WON_SECOND_DAY[when] if key in ("W3", "W8") else WON_DAYS[when]
                final_day = date(year, month, min(days, calendar.monthrange(year, month)[1]))
            close_date = final_day
        elif stage == "lost":
            final_day = today - timedelta(days=when)
            close_date = final_day
        else:
            final_day = today - timedelta(days=entered)
            close_date = today + timedelta(days=when)

        # Work backwards from the final stage to when each earlier stage began.
        hour, minute = WON_HOURS[number % len(WON_HOURS)]
        moments = [_at(final_day, hour, minute, now)]
        for _ in path[:-1]:
            gap = rng.randint(6, 19)
            earlier = moments[0] - timedelta(days=gap)
            moments.insert(0, earlier)

        for index, step in enumerate(path):
            data.stage_events.append(
                dict(deal_id=number, from_stage=path[index - 1] if index else None, to_stage=step,
                     changed_at=moments[index], created_at=moments[index], updated_at=moments[index])
            )
            if index:
                data.activities.append(
                    dict(type="note", description=f"Moved from {stage_label(path[index - 1])} to {stage_label(step)}",
                         occurred_at=moments[index], contact_id=None, deal_id=number, follow_up_date=None,
                         follow_up_done=False, source="stage_change", created_at=moments[index],
                         updated_at=moments[index])
                )

        deal = dict(
            id=number, name=name, organization_id=organization, main_contact_id=contact, stage=stage,
            value=value, probability=probability if probability is not None else default_probability(stage),
            close_date=close_date, position=0, created_at=moments[0], updated_at=moments[-1],
        )
        data.deals.append(deal)
        columns.setdefault(stage, []).append(deal)

    # Positions: the most recently moved deal sits at the top of its column.
    for column in columns.values():
        ordered = sorted(column, key=lambda d: d["updated_at"], reverse=True)
        for position, deal in enumerate(ordered):
            deal["position"] = position

    for kind, description, contact, deal_key, days_ago, follow_up in ACTIVITIES:
        hour, minute = WON_HOURS[len(data.activities) % len(WON_HOURS)]
        moment = _at(today - timedelta(days=days_ago), hour, minute, now)
        follow_up_date, done = (today + timedelta(days=follow_up[0]), follow_up[1]) if follow_up else (None, False)
        data.activities.append(
            dict(type=kind, description=description, occurred_at=moment, contact_id=contact,
                 deal_id=deal_ids[deal_key] if deal_key else None, follow_up_date=follow_up_date,
                 follow_up_done=done, source="user", created_at=moment, updated_at=moment)
        )

    # Ids in time order, so a timeline's order and the ids agree.
    data.activities.sort(key=lambda a: (a["occurred_at"], a["source"] != "stage_change"))
    for number, activity in enumerate(data.activities, start=1):
        activity["id"] = number
    data.stage_events.sort(key=lambda e: (e["deal_id"], e["changed_at"]))
    for number, event in enumerate(data.stage_events, start=1):
        event["id"] = number
    return data


def insert_all(conn: Connection, data: SampleData) -> None:
    conn.execute(insert(organizations), data.organizations)
    conn.execute(insert(contacts), data.contacts)
    conn.execute(insert(deals), data.deals)
    conn.execute(insert(activities), data.activities)
    conn.execute(insert(deal_stage_events), data.stage_events)


def populate(conn: Connection) -> None:
    """Fill empty tables with the sample data for today."""
    insert_all(conn, build(clock.today(), clock.now()))
