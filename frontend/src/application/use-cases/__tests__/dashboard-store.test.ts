import { beforeEach, describe, expect, it } from "vitest";
import { MAX_POINTS, useDashboardStore } from "../dashboard-store";
import type { Alert, Anomaly, MetricSeries } from "@/domain/entities/metric";

const series = (metric: MetricSeries["metric"], values: number[]): MetricSeries => ({
  metric,
  label: metric,
  unit: "",
  current: values[values.length - 1] ?? 0,
  change_pct: 0,
  data: values.map((value, i) => ({ metric, value, timestamp: `2026-01-01T00:00:${String(i).padStart(2, "0")}` })),
});

const anomaly = (id: string, detected_at: string, acknowledged = false): Anomaly => ({
  id,
  metric: "cpu_usage",
  observed_value: 99,
  expected_range: [10, 50],
  confidence: 0.9,
  severity: "high",
  description: "spike",
  detected_at,
  acknowledged,
});

const alert = (id: string, triggered_at: string): Alert => ({
  id,
  metric: "cpu_usage",
  title: "t",
  message: "m",
  severity: "high",
  status: "active",
  anomaly_id: "a",
  triggered_at,
  duration_seconds: 0,
});

beforeEach(() => {
  useDashboardStore.setState({
    metrics: {} as never,
    anomalies: [],
    alerts: [],
    connectionStatus: "connecting",
    lastUpdated: null,
  });
});

describe("applyMetricPoints", () => {
  it("appends one tick to every known series in a single update", () => {
    const s = useDashboardStore.getState();
    s.setMetrics([series("cpu_usage", [10]), series("error_rate", [1])]);
    let updates = 0;
    const unsub = useDashboardStore.subscribe(() => updates++);

    s.applyMetricPoints([
      { metric: "cpu_usage", value: 20, timestamp: "t1" },
      { metric: "error_rate", value: 2, timestamp: "t1" },
    ]);
    unsub();

    const { metrics, lastUpdated } = useDashboardStore.getState();
    expect(updates).toBe(1);
    expect(metrics.cpu_usage.current).toBe(20);
    expect(metrics.error_rate.data).toHaveLength(2);
    expect(lastUpdated).toBe("t1");
  });

  it("ignores points for metrics that were never loaded", () => {
    const s = useDashboardStore.getState();
    s.applyMetricPoints([{ metric: "cpu_usage", value: 1, timestamp: "t" }]);
    expect(useDashboardStore.getState().metrics.cpu_usage).toBeUndefined();
  });

  it("recomputes change_pct against the value 5 samples back", () => {
    const s = useDashboardStore.getState();
    s.setMetrics([series("cpu_usage", [50, 1, 1, 1, 1])]);
    s.applyMetricPoints([{ metric: "cpu_usage", value: 75, timestamp: "t" }]);
    expect(useDashboardStore.getState().metrics.cpu_usage.change_pct).toBe(50);
  });

  it("caps the history window", () => {
    const s = useDashboardStore.getState();
    s.setMetrics([series("cpu_usage", Array.from({ length: MAX_POINTS }, (_, i) => i))]);
    s.applyMetricPoints([{ metric: "cpu_usage", value: 999, timestamp: "t" }]);
    const data = useDashboardStore.getState().metrics.cpu_usage.data;
    expect(data).toHaveLength(MAX_POINTS);
    expect(data[data.length - 1].value).toBe(999);
    expect(data[0].value).toBe(1);
  });
});

describe("anomaly / alert merging", () => {
  it("does not duplicate entries when the snapshot is re-loaded (Retry)", () => {
    const s = useDashboardStore.getState();
    const list = [anomaly("a", "2026-01-01T00:00:02"), anomaly("b", "2026-01-01T00:00:01")];
    s.mergeAnomalies(list);
    s.mergeAnomalies(list);
    expect(useDashboardStore.getState().anomalies.map((a) => a.id)).toEqual(["a", "b"]);
  });

  it("dedupes a live anomaly that also arrives in the snapshot, newest first", () => {
    const s = useDashboardStore.getState();
    s.addAnomaly(anomaly("live", "2026-01-01T00:00:05"));
    s.mergeAnomalies([anomaly("old", "2026-01-01T00:00:01"), anomaly("live", "2026-01-01T00:00:05")]);
    expect(useDashboardStore.getState().anomalies.map((a) => a.id)).toEqual(["live", "old"]);
  });

  it("acknowledges by id", () => {
    const s = useDashboardStore.getState();
    s.mergeAnomalies([anomaly("a", "2026-01-01T00:00:00")]);
    s.acknowledgeAnomaly("a");
    expect(useDashboardStore.getState().anomalies[0].acknowledged).toBe(true);
  });

  it("merges alerts and updates status", () => {
    const s = useDashboardStore.getState();
    s.mergeAlerts([alert("x", "2026-01-01T00:00:00")]);
    s.addAlert(alert("x", "2026-01-01T00:00:00"));
    s.updateAlertStatus("x", "resolved");
    const alerts = useDashboardStore.getState().alerts;
    expect(alerts).toHaveLength(1);
    expect(alerts[0].status).toBe("resolved");
  });
});
