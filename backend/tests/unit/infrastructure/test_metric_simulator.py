"""Unit tests for MetricSimulator's per-tick behaviour."""

from unittest.mock import AsyncMock

from app.domain.entities.metric import MetricName
from app.infrastructure.simulator.metric_simulator import MetricSimulator


async def test_tick_runs_detection_for_every_metric_with_shared_timestamp():
    detect = AsyncMock()
    sim = MetricSimulator(detect_use_case=detect)

    await sim._tick_all_metrics()

    assert detect.execute.await_count == len(MetricName)
    timestamps = {c.args[2] for c in detect.execute.await_args_list}
    assert len(timestamps) == 1


async def test_tick_broadcasts_one_batched_metrics_update():
    detect = AsyncMock()
    broadcast = AsyncMock()
    sim = MetricSimulator(detect_use_case=detect, broadcast_fn=broadcast)

    await sim._tick_all_metrics()

    broadcast.assert_awaited_once()
    message = broadcast.await_args.args[0]
    assert message["type"] == "metrics_update"
    points = message["payload"]["points"]
    assert {p["metric"] for p in points} == {m.value for m in MetricName}
    assert all(p["value"] >= 0 for p in points)


async def test_detection_failure_does_not_stop_the_broadcast():
    detect = AsyncMock()
    detect.execute.side_effect = RuntimeError("model blew up")
    broadcast = AsyncMock()
    sim = MetricSimulator(detect_use_case=detect, broadcast_fn=broadcast)

    await sim._tick_all_metrics()

    broadcast.assert_awaited_once()
