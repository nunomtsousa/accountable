from fastapi import APIRouter

from accountable import clock
from accountable.crm import rules
from accountable.crm.schemas import Choice, Meta, StageInfo

router = APIRouter(tags=["meta"])


@router.get("/meta")
def get_meta() -> Meta:
    """Today's date and the fixed lists the forms and the board are built from."""
    return Meta(
        today=clock.today(),
        stages=[
            StageInfo(key=s.key, label=s.label, default_probability=s.default_probability, is_open=s.is_open)
            for s in rules.STAGES
        ],
        statuses=[Choice(key=key, label=key.capitalize()) for key in rules.STATUSES],
        activity_types=[Choice(key=key, label=key.capitalize()) for key in rules.ACTIVITY_TYPES],
    )
