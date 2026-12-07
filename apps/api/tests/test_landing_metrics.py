from datetime import timedelta
from uuid import uuid4

from app.models import Agency, LandingEvent, now_utc
from conftest import TestingSession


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
    assert metrics.pop("demos") == [
        {"sector": sector, "tried": 1, "followed": 1, "attributed": int(sector == "booking")}
        for sector in ("store", "service", "booking")
    ]
    assert metrics == {"views": 3, "visitors": 2, "store": 1, "service": 1, "booking": 1,
                       "clicks": 2, "clickers": 2}
    assert client.get("/api/dashboard/metrics?days=14").json()["landing"]["visitors"] == 3
    client.cookies.clear()
    assert client.get("/api/dashboard/metrics").status_code == 401


def test_demo_attribution_order_and_period(authenticated_client):
    client = authenticated_client
    assert all(not any((d["tried"], d["followed"], d["attributed"]))
               for d in client.get("/api/dashboard/metrics?days=7").json()["landing"]["demos"])
    with TestingSession() as db:
        owner = db.query(Agency).one()
        start = now_utc() - timedelta(hours=4)

        def timeline(*events, days_ago=0):
            browser = uuid4()
            for index, kind in enumerate(events):
                db.add(LandingEvent(id=uuid4(), agency_id=owner.id, visitor_id=browser, kind=kind,
                                    created_at=start + timedelta(seconds=index, days=-days_ago)))

        timeline("visit", "whatsapp", "demo_store", "demo_service", "demo_store", "whatsapp",
                 "demo_booking", "whatsapp", "whatsapp")
        timeline("visit", "whatsapp", "demo_booking")
        timeline("demo_booking", "whatsapp")  # No visit in the cohort.
        timeline("demo_store", "visit", "demo_service", "whatsapp")
        timeline("visit", "demo_booking", "whatsapp", days_ago=9)
        db.commit()

    metrics = client.get("/api/dashboard/metrics?days=7").json()["landing"]
    assert metrics["visitors"] == 3
    assert metrics["demos"] == [
        {"sector": "store", "tried": 1, "followed": 1, "attributed": 1},
        {"sector": "service", "tried": 2, "followed": 2, "attributed": 1},
        {"sector": "booking", "tried": 2, "followed": 1, "attributed": 0},
    ]
    assert client.get("/api/dashboard/metrics?days=14").json()["landing"]["demos"][2] == {
        "sector": "booking", "tried": 3, "followed": 2, "attributed": 1}

