"""Integration tests for app-level hardening: security headers and WebSocket origin checks."""

from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect
import pytest

from app.core.config import settings
from app.main import create_app


@pytest.fixture
def app_client():
    # Not entering the context manager means the lifespan (simulator) never starts
    return TestClient(create_app())


def test_security_headers_present_on_api_responses(app_client):
    response = app_client.get("/api/health")
    assert response.headers["X-Content-Type-Options"] == "nosniff"
    assert response.headers["X-Frame-Options"] == "DENY"
    assert "default-src 'none'" in response.headers["Content-Security-Policy"]


def test_cors_preflight_allows_configured_origin(app_client):
    origin = settings.cors_origins[0]
    response = app_client.options(
        "/api/alerts/abc/resolve",
        headers={"Origin": origin, "Access-Control-Request-Method": "PATCH"},
    )
    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == origin


def test_websocket_rejects_foreign_origin(app_client):
    with pytest.raises(WebSocketDisconnect) as exc:
        with app_client.websocket_connect("/ws/metrics", headers={"Origin": "https://evil.example"}) as ws:
            ws.receive_text()
    assert exc.value.code == 1008


def test_websocket_accepts_allowed_origin(app_client):
    with app_client.websocket_connect("/ws/metrics", headers={"Origin": settings.cors_origins[0]}) as ws:
        ws.send_text("ping")  # handshake succeeded; connection is open
