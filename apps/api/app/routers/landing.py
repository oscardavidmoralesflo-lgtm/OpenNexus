"""Anonymous first-party events for this installation's public landing."""
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, ConfigDict, UUID4
from sqlalchemy import select, text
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
    rows = db.execute(text("""
        WITH period AS (
            SELECT visitor_id, kind, created_at FROM landing_events
            WHERE agency_id = :agency_id AND created_at >= :since
        ), visits AS (
            SELECT visitor_id, min(created_at) AS first_visit
            FROM period WHERE kind = 'visit' GROUP BY visitor_id
        ), trials AS (
            SELECT p.* FROM period p JOIN visits v USING (visitor_id)
            WHERE p.kind IN ('demo_store', 'demo_service', 'demo_booking')
              AND p.created_at >= v.first_visit
        ), first_trials AS (
            SELECT visitor_id, kind, min(created_at) AS first_trial
            FROM trials GROUP BY visitor_id, kind
        ), click_window AS (
            SELECT p.visitor_id, min(p.created_at) AS first_click, max(p.created_at) AS last_click
            FROM period p
            JOIN (SELECT visitor_id, min(first_trial) AS started FROM first_trials GROUP BY visitor_id) f
                USING (visitor_id)
            WHERE p.kind = 'whatsapp' AND p.created_at > f.started GROUP BY p.visitor_id
        ), preceding_trials AS (
            SELECT t.*, dense_rank() OVER (PARTITION BY visitor_id ORDER BY created_at DESC) AS recency
            FROM trials t JOIN click_window c USING (visitor_id) WHERE t.created_at < c.first_click
        ), attributed AS (
            SELECT visitor_id, min(kind) AS kind FROM preceding_trials WHERE recency = 1
            GROUP BY visitor_id HAVING count(DISTINCT kind) = 1
        ), funnel AS (
            SELECT f.kind, count(*) AS tried,
                count(*) FILTER (WHERE c.last_click > f.first_trial) AS followed,
                count(*) FILTER (WHERE a.kind = f.kind) AS attributed
            FROM first_trials f LEFT JOIN click_window c USING (visitor_id)
            LEFT JOIN attributed a USING (visitor_id) GROUP BY f.kind
        )
        SELECT p.kind, count(*) AS events, count(DISTINCT p.visitor_id) AS visitors,
               f.tried, f.followed, f.attributed
        FROM period p LEFT JOIN funnel f USING (kind)
        GROUP BY p.kind, f.tried, f.followed, f.attributed
    """), {"agency_id": agency_id, "since": since})
    counts = {row.kind: row for row in rows}
    def count(kind, field):
        row = counts.get(kind)
        return (getattr(row, field) or 0) if row else 0

    sectors = ("store", "service", "booking")
    return {
        "views": count("visit", "events"), "visitors": count("visit", "visitors"),
        "clicks": count("whatsapp", "events"), "clickers": count("whatsapp", "visitors"),
        **{sector: count("demo_" + sector, "visitors") for sector in sectors},
        "demos": [{"sector": sector, **{field: count("demo_" + sector, field)
                   for field in ("tried", "followed", "attributed")}} for sector in sectors],
    }
