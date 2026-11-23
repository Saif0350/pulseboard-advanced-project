"""
LAYER 3 — INFRASTRUCTURE — app/infrastructure/websocket/connection_manager.py
────────────────────────────────────────────────────────────────────────────────
LESSON: The ConnectionManager is the WebSocket hub — it maintains a registry
of all connected browser clients and broadcasts messages to all of them.

WHY is this in infrastructure and not presentation (FastAPI route)?
  - The broadcast function is injected INTO the use case as a callback
  - The use case calls broadcast() without knowing it's a WebSocket
  - This means you could swap WebSockets for Server-Sent Events (SSE)
    or a message queue (Redis Pub/Sub) by changing only this file

Scalability notes:
  - The envelope is serialised ONCE per broadcast, not once per client.
  - Sends fan out concurrently with a per-client timeout, so one slow or
    stalled client can never hold up delivery to everyone else.
  - A connection cap protects the process from unbounded socket growth.
"""

from __future__ import annotations

import asyncio
import json
import logging
from datetime import datetime
from typing import Set

from fastapi import WebSocket

logger = logging.getLogger(__name__)


class ConnectionLimitReached(Exception):
    """Raised when the hub is at capacity and refuses a new client."""


class ConnectionManager:
    """Maintains all active WebSocket connections and broadcasts to all of them."""

    def __init__(self, max_connections: int = 500, send_timeout: float = 5.0) -> None:
        self._active: Set[WebSocket] = set()
        self._sequence = 0
        self._max_connections = max_connections
        self._send_timeout = send_timeout

    async def connect(self, ws: WebSocket) -> None:
        if len(self._active) >= self._max_connections:
            raise ConnectionLimitReached()
        await ws.accept()
        self._active.add(ws)
        logger.info("WebSocket connected. Total: %d", len(self._active))

    def disconnect(self, ws: WebSocket) -> None:
        if ws in self._active:
            self._active.discard(ws)
            logger.info("WebSocket disconnected. Total: %d", len(self._active))

    async def _send(self, ws: WebSocket, message: str) -> bool:
        try:
            await asyncio.wait_for(ws.send_text(message), timeout=self._send_timeout)
            return True
        except Exception:  # noqa: BLE001 — any failure means the client is gone
            return False

    async def broadcast(self, data: dict) -> None:
        """
        Send a message to ALL connected clients.
        Wraps the payload in a standard envelope with type, timestamp, sequence.
        Removes dead or stalled connections silently.
        """
        if not self._active:
            return

        self._sequence += 1
        envelope = {
            **data,
            "timestamp": datetime.utcnow().isoformat(),
            "sequence": self._sequence,
        }
        message = json.dumps(envelope, separators=(",", ":"))

        # Snapshot before awaiting so connects/disconnects mid-send are safe
        clients = list(self._active)
        results = await asyncio.gather(*(self._send(ws, message) for ws in clients))

        for ws, ok in zip(clients, results):
            if not ok:
                self.disconnect(ws)

    async def send_heartbeat(self) -> None:
        """Send a keep-alive ping every 30s so clients know the stream is live."""
        await self.broadcast({"type": "heartbeat", "payload": {}})

    @property
    def connection_count(self) -> int:
        return len(self._active)
