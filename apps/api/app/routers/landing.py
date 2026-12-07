"""Anonymous first-party events for this installation's public landing."""
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, ConfigDict, UUID4
from sqlalchemy import distinct, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Agency, LandingEvent
from ..ratelimit import RateLimiter

router = APIRouter(prefix="/landing", tags=["Landing"])
limit_events = RateLimiter(120, 60, name="landing-events")


class EventIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    event_id: UUID4
    visitor_id: UUID4
    kind: Literal["visit", "demo_store", "demo_service", "demo_booking", "whatsapp"]


@router.post("/events", status_code=204, dependencies=[Depends(limit_events)])
def record_event(event: EventIn, db: Session = Depends(get_db)):
    # A deployment serves one agency. Never accept the tenant from the browser.
    owners = db.scalars(select(Agency.id).limit(2)).all()
    if len(owners) != 1:
        raise HTTPException(503, "Landing owner unavailable")
    db.execute(insert(LandingEvent).values(id=event.event_id, agency_id=owners[0],
               visitor_id=event.visitor_id, kind=event.kind).on_conflict_do_nothing(index_elements=["id"]))
    db.commit()
    return Response(status_code=204)


def landing_totals(db: Session, agency_id: UUID, since):
    groups = db.execute(select(LandingEvent.kind, func.count(), func.count(distinct(LandingEvent.visitor_id)))
                        .where(LandingEvent.agency_id == agency_id, LandingEvent.created_at >= since)
                        .group_by(LandingEvent.kind))
    counts = {kind: (events, visitors) for kind, events, visitors in groups}
    views, visitors = counts.get("visit", (0, 0))
    clicks, clickers = counts.get("whatsapp", (0, 0))
    return {"views": views, "visitors": visitors, "clicks": clicks, "clickers": clickers,
            "store": counts.get("demo_store", (0, 0))[1],
            "service": counts.get("demo_service", (0, 0))[1],
            "booking": counts.get("demo_booking", (0, 0))[1]}

