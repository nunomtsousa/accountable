"""Request and response models for the CRM API (spec 3.4). These are the contract the frontend's
generated types come from, so change them deliberately."""

from datetime import date, datetime
from typing import Annotated, ClassVar, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator, model_validator

from accountable.crm import rules

Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
Status = Literal["lead", "qualified", "customer"]
ActivityType = Literal["note", "call", "email"]
ActivitySource = Literal["user", "stage_change"]
FollowUpState = Literal["overdue", "today", "upcoming", "done"]

assert Stage.__args__ == rules.STAGE_KEYS
assert Status.__args__ == rules.STATUSES
assert ActivityType.__args__ == rules.ACTIVITY_TYPES

RequiredText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=300)]
OptionalText = Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=5000)]


def _blank_to_none(value):
    """An empty text box means "nothing": store null, not an empty string."""
    return None if isinstance(value, str) and not value.strip() else value


class Model(BaseModel):
    model_config = ConfigDict(from_attributes=True, extra="forbid")


class Ref(BaseModel):
    """A link to another record: its id and name."""

    id: int
    name: str


class UpdateModel(Model):
    """A PATCH body. Only the fields that are sent are changed, so null is different from missing."""

    # Fields that may be sent as a value but never as null.
    NOT_NULLABLE: ClassVar[tuple[str, ...]] = ()

    @model_validator(mode="after")
    def _no_nulls(self):
        for name in type(self).NOT_NULLABLE:
            if name in self.model_fields_set and getattr(self, name) is None:
                raise ValueError(f"{name} can't be empty")
        return self


# ---- Meta -------------------------------------------------------------------------------------


class StageInfo(BaseModel):
    key: Stage
    label: str
    default_probability: int
    is_open: bool


class Choice(BaseModel):
    key: str
    label: str


class Meta(BaseModel):
    today: date
    stages: list[StageInfo]
    statuses: list[Choice]
    activity_types: list[Choice]


# ---- Organizations ----------------------------------------------------------------------------


class OrganizationIn(Model):
    name: RequiredText
    website: OptionalText = None
    industry: OptionalText = None
    notes: OptionalText = None

    _blank = field_validator("website", "industry", "notes", mode="before")(_blank_to_none)


class OrganizationUpdate(UpdateModel):
    NOT_NULLABLE: ClassVar[tuple[str, ...]] = ("name",)
    name: RequiredText | None = None
    website: OptionalText = None
    industry: OptionalText = None
    notes: OptionalText = None

    _blank = field_validator("website", "industry", "notes", mode="before")(_blank_to_none)


class OrganizationOut(Model):
    id: int
    name: str
    website: str | None
    industry: str | None
    notes: str | None
    contact_count: int
    deal_count: int
    created_at: datetime
    updated_at: datetime


class OrganizationImpact(BaseModel):
    """What deleting the organization leaves behind: contacts and deals that lose their organization."""

    contacts: int
    deals: int


# ---- Contacts ---------------------------------------------------------------------------------


class ContactIn(Model):
    name: RequiredText
    email: OptionalText = None
    phone: OptionalText = None
    job_title: OptionalText = None
    organization_id: int | None = None
    status: Status = "lead"

    _blank = field_validator("email", "phone", "job_title", mode="before")(_blank_to_none)


class ContactUpdate(UpdateModel):
    NOT_NULLABLE: ClassVar[tuple[str, ...]] = ("name", "status")
    name: RequiredText | None = None
    email: OptionalText = None
    phone: OptionalText = None
    job_title: OptionalText = None
    organization_id: int | None = None
    status: Status | None = None

    _blank = field_validator("email", "phone", "job_title", mode="before")(_blank_to_none)


class ContactOut(Model):
    id: int
    name: str
    email: str | None
    phone: str | None
    job_title: str | None
    status: Status
    organization: Ref | None
    created_at: datetime
    updated_at: datetime


class ContactImpact(BaseModel):
    """What deleting the contact does: their activities go, and deals lose their main contact."""

    activities: int
    deals: int


# ---- Deals ------------------------------------------------------------------------------------


class DealIn(Model):
    name: RequiredText
    organization_id: int | None = None
    main_contact_id: int | None = None
    stage: Stage = "new"
    value: Annotated[int, Field(ge=0)] = 0
    # None means the stage's usual probability (R-4).
    probability: Annotated[int, Field(ge=0, le=100)] | None = None
    close_date: date | None = None


class DealUpdate(UpdateModel):
    NOT_NULLABLE: ClassVar[tuple[str, ...]] = ("name", "stage", "value", "probability")
    name: RequiredText | None = None
    organization_id: int | None = None
    main_contact_id: int | None = None
    stage: Stage | None = None
    value: Annotated[int, Field(ge=0)] | None = None
    probability: Annotated[int, Field(ge=0, le=100)] | None = None
    close_date: date | None = None


class DealOut(Model):
    id: int
    name: str
    organization: Ref | None
    main_contact: Ref | None
    stage: Stage
    value: int
    probability: int
    expected_revenue: int
    close_date: date | None
    position: int
    is_late: bool
    days_late: int
    created_at: datetime
    updated_at: datetime


class DealImpact(BaseModel):
    """What deleting the deal does: its activities, including stage changes, are deleted."""

    activities: int


class DealMove(Model):
    stage: Stage
    index: Annotated[int, Field(ge=0)]


# ---- Organization and contact pages -----------------------------------------------------------


class OrganizationDetail(OrganizationOut):
    contacts: list[ContactOut]
    deals: list[DealOut]


class ContactDetail(ContactOut):
    """The contact with the deals where they are the main contact."""

    deals: list[DealOut]


# ---- Activities -------------------------------------------------------------------------------


class ActivityIn(Model):
    type: ActivityType = "note"
    description: RequiredText
    occurred_at: datetime | None = None
    contact_id: int | None = None
    deal_id: int | None = None
    follow_up_date: date | None = None
    follow_up_done: bool = False

    @model_validator(mode="after")
    def _needs_a_link(self):
        if self.contact_id is None and self.deal_id is None:
            raise ValueError("An activity needs a contact or a deal")
        return self


class ActivityUpdate(UpdateModel):
    NOT_NULLABLE: ClassVar[tuple[str, ...]] = ("type", "description", "occurred_at", "follow_up_done")
    type: ActivityType | None = None
    description: RequiredText | None = None
    occurred_at: datetime | None = None
    contact_id: int | None = None
    deal_id: int | None = None
    follow_up_date: date | None = None
    follow_up_done: bool | None = None


class ActivityOut(Model):
    id: int
    type: ActivityType
    description: str
    occurred_at: datetime
    contact: Ref | None
    deal: Ref | None
    follow_up_date: date | None
    follow_up_done: bool
    follow_up_state: FollowUpState | None
    # Days from today to the follow-up date: negative when it has passed. Null with no follow-up.
    follow_up_days: int | None
    source: ActivitySource
    created_at: datetime
    updated_at: datetime


# ---- Dashboard --------------------------------------------------------------------------------


class Kpis(BaseModel):
    open_value: int
    open_count: int
    late_count: int
    expected_revenue: int
    revenue_won: int
    deals_won: int


class OpenStage(BaseModel):
    stage: Stage
    value: int
    count: int


class MonthWon(BaseModel):
    month: str  # "2026-12"
    deals_won: int
    revenue_won: int


class FunnelStep(BaseModel):
    stage: Stage
    value: int
    count: int
    # This step's value as a share (0 to 1) of the step before. Null for the first step.
    share: float | None


class Funnel(BaseModel):
    steps: list[FunnelStep]
    # Won deals as a share (0 to 1) of won and lost deals. Null when nothing has closed.
    win_rate: float | None
    won_count: int
    lost_count: int


class Lost(BaseModel):
    count: int
    value: int


class FollowUps(BaseModel):
    overdue: list[ActivityOut]
    today: list[ActivityOut]
    upcoming: list[ActivityOut]


class Dashboard(BaseModel):
    months: Literal[3, 6, 12]
    kpis: Kpis
    open_by_stage: list[OpenStage]
    monthly: list[MonthWon]
    funnel: Funnel
    lost: Lost
    follow_ups: FollowUps
    recent_activity: list[ActivityOut]
