"""
LAYER 4 — PRESENTATION — app/presentation/api/routes/websocket.py
────────────────────────────────────────────────────────────────────
LESSON: The WebSocket route is tiny — it just registers the connection
and waits. All the interesting work happens in the ConnectionManager
and the simulator (which calls broadcast() via the use case).

Client connection lifecycle:
  connect → receive messages (heartbeats) → disconnect on error/close

Security:
  Browsers do NOT apply CORS to WebSockets, so any website could open a
  socket to this API from a visitor's browser (Cross-Site WebSocket
  Hijacking). We therefore check the Origin header against the same
  allow-list used for CORS. Non-browser clients (no Origin) are allowed.

The try/finally guarantees we always remove the client from the registry
even if the connection drops without a proper close frame.
"""

from typing import Optional

from fastapi import APIRouter, WebSocket, WebSocketDisconnect, status

from app.core.config import settings
from app.core.dependencies import get_connection_manager
from app.infrastructure.websocket.connection_manager import ConnectionLimitReached

router = APIRouter(tags=["websocket"])

# Client → server frames are only keep-alive pings; anything large is abuse.
_MAX_CLIENT_FRAME = 1024


def _origin_allowed(origin: Optional[str]) -> bool:
    if origin is None:
        return True
    allowed = settings.cors_origins
    return "*" in allowed or origin.rstrip("/") in {o.rstrip("/") for o in allowed}


@router.websocket("/ws/metrics")
async def metrics_websocket(ws: WebSocket) -> None:
    """
    WebSocket endpoint that streams real-time metric updates and anomaly alerts.

    The client connects once and receives a continuous stream of JSON messages:
      { "type": "metrics_update",   "payload": {...}, "timestamp": "...", "sequence": N }
      { "type": "anomaly_detected", "payload": {...}, "timestamp": "...", "sequence": N }
      { "type": "heartbeat",        "payload": {},    "timestamp": "...", "sequence": N }
    """
    if not _origin_allowed(ws.headers.get("origin")):
        await ws.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    manager = get_connection_manager()
    try:
        await manager.connect(ws)
    except ConnectionLimitReached:
        await ws.close(code=status.WS_1013_TRY_AGAIN_LATER)
        return

    try:
        while True:
            # Keep the connection alive by waiting for any client message.
            # Clients send a ping every 25s; we just discard it.
            message = await ws.receive_text()
            if len(message) > _MAX_CLIENT_FRAME:
                await ws.close(code=status.WS_1009_MESSAGE_TOO_BIG)
                break
    except WebSocketDisconnect:
        pass
    except Exception:  # noqa: BLE001
        pass
    finally:
        manager.disconnect(ws)
