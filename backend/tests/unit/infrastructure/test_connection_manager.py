"""Unit tests for the WebSocket ConnectionManager hub."""

import asyncio
import json
from unittest.mock import AsyncMock

import pytest

from app.infrastructure.websocket.connection_manager import (
    ConnectionLimitReached,
    ConnectionManager,
)


def _ws(send=None):
    ws = AsyncMock()
    ws.send_text = send or AsyncMock()
    return ws


async def test_broadcast_wraps_envelope_and_increments_sequence():
    manager = ConnectionManager()
    ws = _ws()
    await manager.connect(ws)

    await manager.broadcast({"type": "heartbeat", "payload": {}})
    await manager.broadcast({"type": "heartbeat", "payload": {}})

    first, second = (json.loads(c.args[0]) for c in ws.send_text.await_args_list)
    assert first["type"] == "heartbeat"
    assert "timestamp" in first
    assert (first["sequence"], second["sequence"]) == (1, 2)


async def test_failed_client_is_removed_others_still_receive():
    manager = ConnectionManager()
    healthy = _ws()
    broken = _ws(AsyncMock(side_effect=RuntimeError("closed")))
    await manager.connect(healthy)
    await manager.connect(broken)

    await manager.broadcast({"type": "x", "payload": {}})

    healthy.send_text.assert_awaited_once()
    assert manager.connection_count == 1


async def test_stalled_client_times_out_without_blocking_others():
    async def never_returns(_msg):
        await asyncio.sleep(10)

    manager = ConnectionManager(send_timeout=0.05)
    healthy = _ws()
    stalled = _ws(AsyncMock(side_effect=never_returns))
    await manager.connect(healthy)
    await manager.connect(stalled)

    await asyncio.wait_for(manager.broadcast({"type": "x", "payload": {}}), timeout=1)

    healthy.send_text.assert_awaited_once()
    assert manager.connection_count == 1


async def test_connection_limit_rejects_extra_clients():
    manager = ConnectionManager(max_connections=1)
    await manager.connect(_ws())
    extra = _ws()

    with pytest.raises(ConnectionLimitReached):
        await manager.connect(extra)
    extra.accept.assert_not_awaited()


async def test_disconnect_unknown_client_is_noop():
    manager = ConnectionManager()
    manager.disconnect(_ws())
    assert manager.connection_count == 0
