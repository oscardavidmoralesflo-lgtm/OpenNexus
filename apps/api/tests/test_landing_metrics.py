from datetime import timedelta
from uuid import uuid4

from app.models import Agency, LandingEvent, now_utc
from .conftest import TestingSession


def test_landing_funnel(authenticated_client):
    client = authenticated_client
    visitor, other = uuid4(), uuid4()

    def post(kind, browser=visitor, event=None):
        return client.post("/api/landing/events", json={"event_id": str(event or uuid4()),
                           "visitor_id": str(browser), "kind": kind})

    retry = uuid4()
    for kind in ("visit", "visit", "demo_store", "demo_store", "demo_service", "demo_booking", "whatsapp"):
        assert post(kind).status_code == 204
    assert post("visit", other).status_code == 204
    for _ in range(2):
        assert post("whatsapp", other, retry).status_code == 204
    assert post("unsupported").status_code == 422
    with TestingSession() as db:
        owner = db.query(Agency).one()
        db.add(LandingEvent(id=uuid4(), agency_id=owner.id, visitor_id=uuid4(), kind="visit",
                            created_at=now_utc() - timedelta(days=10)))
        second = Agency(name="Other", slug="other")
        db.add(second)
        db.flush()
        db.add(LandingEvent(id=uuid4(), agency_id=second.id, visitor_id=uuid4(), kind="whatsapp"))
        db.commit()

    assert post("visit").status_code == 503
    metrics = client.get("/api/dashboard/metrics?days=7").json()["landing"]
    assert metrics == {"views": 3, "visitors": 2, "store": 1, "service": 1, "booking": 1,
                       "clicks": 2, "clickers": 2}
    assert client.get("/api/dashboard/metrics?days=14").json()["landing"]["visitors"] == 3
    client.cookies.clear()
    assert client.get("/api/dashboard/metrics").status_code == 401

