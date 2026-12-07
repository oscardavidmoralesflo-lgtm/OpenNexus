from datetime import timedelta

from fastapi.testclient import TestClient

from conftest import login_legacy_owner

from app.config import get_settings
from app.models import now_utc


def test_qr_alerts_reconnection_and_agency_boundaries(authenticated_client: TestClient):
    client = authenticated_client
    customer = client.post("/api/clients", json={"name": "Test customer"}).json()
    agent = client.post("/api/agents", json={"client_id": customer["id"], "name": "Test agent"}).json()
    line = client.post(f"/api/whatsapp/clients/{customer['id']}/channels", json={"agent_id": agent["id"]}).json()
    bridge = f"/api/internal/whatsapp/channels/{line['id']}"
    headers = {"X-Bridge-Token": get_settings().whatsapp_bridge_token}
    monitor = "/api/whatsapp-monitor"

    assert client.get(monitor).json() == []
    for status in ("connected", "reconnecting"):
        assert client.put(f"{bridge}/status", headers=headers, json={"status": status}).status_code == 204
    [alert] = client.get(monitor).json()
    assert alert["disconnected_at"] and alert["id"] == line["id"]
    assert client.put(f"{bridge}/status", headers=headers, json={"status": "connected"}).status_code == 204
    assert client.get(monitor).json() == []

    old = (now_utc() - timedelta(hours=25)).isoformat()
    event = now_utc().isoformat()
    assert client.put(f"{bridge}/delivery", json={"status": "failed", "occurred_at": event}).status_code == 401
    for status, time in (("failed", old), ("confirmed", event), ("confirmed", old)):
        assert client.put(f"{bridge}/delivery", headers=headers, json={"status": status, "occurred_at": time}).status_code == 204
    assert client.get(monitor).json() == []
    [health] = client.get(monitor, params={"client_id": customer["id"]}).json()
    assert health["last_delivery_at"].startswith(event[:23])
    assert client.put(f"{bridge}/delivery", headers=headers, json={"status": "failed", "occurred_at": event}).status_code == 204
    assert client.delete(f"{bridge}/auth", headers=headers, params={"reason": "unlinked"}).status_code == 204
    [alert] = client.get(monitor).json()
    assert alert["disconnected_at"] and alert["last_failure_at"]
    assert client.delete(f"{bridge}/auth", headers=headers).status_code == 204
    [alert] = client.get(monitor).json()
    assert alert["disconnected_at"] is None and alert["last_failure_at"]

    login_legacy_owner(client)
    assert client.get(monitor).json() == []
    assert client.get(monitor, params={"client_id": customer["id"]}).status_code == 404
