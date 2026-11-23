/*
  APPLICATION — ZUSTAND STORE — src/application/use-cases/dashboard-store.ts
  ────────────────────────────────────────────────────────────────────────────
  LESSON: Zustand is the application state manager (like Redux but minimal).

  In Clean Architecture terms this is the APPLICATION layer of the frontend:
  - It holds the current state (metrics, anomalies, alerts)
  - It exposes actions (use cases): updateMetric, addAnomaly, resolveAlert
  - Components READ from the store; they don't manage state themselves

  WHY Zustand over Redux?
    - No boilerplate (no actions/reducers/selectors files)
    - Hooks-based — feels natural in React
    - Immer-style mutations via the set callback
    - Tiny bundle (under 1kb minzipped)

  Performance notes:
    - Live ticks arrive as ONE batched frame → ONE store update per second
      (not one per metric), so subscribers re-render once per tick.
    - Anomalies/alerts are upserted by id, so re-loading the snapshot (Retry,
      reconnect) never duplicates entries that also arrived over the socket.

  Interview answer: "I used Zustand as my application state layer because it
  cleanly separates state logic from UI components, making each independently
  testable — consistent with Clean Architecture."
*/

import { create } from "zustand";
import { devtools } from "zustand/middleware";
import type {
  Alert,
  AlertStatus,
  Anomaly,
  ConnectionStatus,
  MetricName,
  MetricPoint,
  MetricSeries,
} from "@/domain/entities/metric";

/** Points kept per series in the browser (2 min at 1 Hz). */
export const MAX_POINTS = 120;
export const MAX_ANOMALIES = 100;
export const MAX_ALERTS = 50;
/** Mirrors MetricSeries.change_pct(window=5) on the backend. */
const CHANGE_WINDOW = 5;

interface DashboardState {
  // ── State ──────────────────────────────────────────────────────────────────
  metrics: Record<MetricName, MetricSeries>;
  anomalies: Anomaly[];
  alerts: Alert[];
  connectionStatus: ConnectionStatus;
  lastUpdated: string | null;

  // ── Actions (Use Cases) ────────────────────────────────────────────────────
  setMetrics: (metrics: MetricSeries[]) => void;
  updateMetricPoint: (metric: MetricName, point: MetricPoint) => void;
  applyMetricPoints: (points: MetricPoint[]) => void;
  addAnomaly: (anomaly: Anomaly) => void;
  mergeAnomalies: (anomalies: Anomaly[]) => void;
  acknowledgeAnomaly: (id: string) => void;
  addAlert: (alert: Alert) => void;
  mergeAlerts: (alerts: Alert[]) => void;
  updateAlertStatus: (id: string, status: AlertStatus) => void;
  setConnectionStatus: (status: ConnectionStatus) => void;
}

const EMPTY_METRICS = {} as Record<MetricName, MetricSeries>;

function computeChangePct(data: MetricPoint[]): number {
  if (data.length < CHANGE_WINDOW + 1) return 0;
  const old = data[data.length - (CHANGE_WINDOW + 1)].value;
  const latest = data[data.length - 1].value;
  if (old === 0) return 0;
  return Math.round(((latest - old) / old) * 10000) / 100;
}

function appendPoint(series: MetricSeries, point: MetricPoint): MetricSeries {
  const data = series.data.length >= MAX_POINTS
    ? [...series.data.slice(series.data.length - MAX_POINTS + 1), point]
    : [...series.data, point];
  return { ...series, current: point.value, change_pct: computeChangePct(data), data };
}

/** Upsert by id; incoming items win. Result is newest-first and capped. */
function upsertById<T extends { id: string }>(
  existing: T[],
  incoming: T[],
  getTime: (item: T) => string,
  limit: number,
): T[] {
  if (incoming.length === 0) return existing;
  const byId = new Map(existing.map((item) => [item.id, item]));
  for (const item of incoming) byId.set(item.id, item);
  return Array.from(byId.values())
    .sort((a, b) => (getTime(a) < getTime(b) ? 1 : getTime(a) > getTime(b) ? -1 : 0))
    .slice(0, limit);
}

const anomalyTime = (a: Anomaly) => a.detected_at;
const alertTime = (a: Alert) => a.triggered_at;

export const useDashboardStore = create<DashboardState>()(
  devtools(
    (set) => ({
      // Initial state
      metrics: EMPTY_METRICS,
      anomalies: [],
      alerts: [],
      connectionStatus: "connecting",
      lastUpdated: null,

      // Load the full snapshot on initial mount
      setMetrics: (metricsList) =>
        set(
          (state) => ({
            metrics: metricsList.reduce(
              (acc, series) => ({ ...acc, [series.metric]: series }),
              state.metrics
            ),
            lastUpdated: new Date().toISOString(),
          }),
          false,
          "setMetrics"
        ),

      // Append a single new point
      updateMetricPoint: (metric, point) =>
        set(
          (state) => {
            const existing = state.metrics[metric];
            if (!existing) return state;
            return {
              metrics: { ...state.metrics, [metric]: appendPoint(existing, point) },
              lastUpdated: point.timestamp,
            };
          },
          false,
          "updateMetricPoint"
        ),

      // Append a whole tick (one point per metric) in a single update
      applyMetricPoints: (points) =>
        set(
          (state) => {
            if (points.length === 0) return state;
            const metrics = { ...state.metrics };
            let changed = false;
            for (const point of points) {
              const existing = metrics[point.metric];
              if (!existing) continue;
              metrics[point.metric] = appendPoint(existing, point);
              changed = true;
            }
            if (!changed) return state;
            return { metrics, lastUpdated: points[points.length - 1].timestamp };
          },
          false,
          "applyMetricPoints"
        ),

      addAnomaly: (anomaly) =>
        set(
          (state) => ({
            anomalies: upsertById(state.anomalies, [anomaly], anomalyTime, MAX_ANOMALIES),
          }),
          false,
          "addAnomaly"
        ),

      mergeAnomalies: (anomalies) =>
        set(
          (state) => ({
            anomalies: upsertById(state.anomalies, anomalies, anomalyTime, MAX_ANOMALIES),
          }),
          false,
          "mergeAnomalies"
        ),

      acknowledgeAnomaly: (id) =>
        set(
          (state) => ({
            anomalies: state.anomalies.map((a) =>
              a.id === id ? { ...a, acknowledged: true } : a
            ),
          }),
          false,
          "acknowledgeAnomaly"
        ),

      addAlert: (alert) =>
        set(
          (state) => ({
            alerts: upsertById(state.alerts, [alert], alertTime, MAX_ALERTS),
          }),
          false,
          "addAlert"
        ),

      mergeAlerts: (alerts) =>
        set(
          (state) => ({
            alerts: upsertById(state.alerts, alerts, alertTime, MAX_ALERTS),
          }),
          false,
          "mergeAlerts"
        ),

      updateAlertStatus: (id, status) =>
        set(
          (state) => ({
            alerts: state.alerts.map((a) =>
              a.id === id ? { ...a, status } : a
            ),
          }),
          false,
          "updateAlertStatus"
        ),

      setConnectionStatus: (connectionStatus) =>
        set((state) => (state.connectionStatus === connectionStatus ? state : { connectionStatus }), false, "setConnectionStatus"),
    }),
    { name: "PulseBoard", enabled: process.env.NODE_ENV !== "production" }
  )
);
