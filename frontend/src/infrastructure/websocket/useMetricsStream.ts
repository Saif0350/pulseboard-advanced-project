/*
  INFRASTRUCTURE — WEBSOCKET — src/infrastructure/websocket/useMetricsStream.ts
  ────────────────────────────────────────────────────────────────────────────────
  LESSON: This is the frontend's infrastructure layer — it handles the
  low-level WebSocket connection and translates raw messages into domain
  store actions (use cases).

  Key engineering decisions:
  1. EXPONENTIAL BACKOFF reconnection with jitter — don't hammer the server
     on failure (1s → 2s → 4s → 8s → max 30s, ±20% so clients don't stampede)
  2. Message type dispatch — switch on "type" field, ignore unknown types
  3. Connection status is exposed to the UI so users see "connected/disconnected"
  4. Cleanup on unmount — essential to prevent memory leaks in React
  5. Store actions are read via getState(), so this hook never subscribes
     the host component to store changes (no re-render per message).
  6. onReconnect lets the page re-sync the snapshot to fill any gap.

  Interview talking point: "I implemented exponential backoff reconnection
  so the dashboard gracefully recovers from network blips without manual refresh,
  which is critical for an operations tool where uptime visibility is essential."
*/

"use client";

import { useEffect, useRef } from "react";
import { useDashboardStore } from "@/application/use-cases/dashboard-store";
import type { Alert, Anomaly, MetricPoint } from "@/domain/entities/metric";

const WS_URL = process.env.NEXT_PUBLIC_WS_URL ?? "ws://localhost:8000";
const INITIAL_RETRY_DELAY_MS = 1000;
const MAX_RETRY_DELAY_MS = 30_000;
const PING_INTERVAL_MS = 25_000;

type StreamMessage =
  | { type: "metrics_update"; payload: { points: MetricPoint[] } }
  | { type: "anomaly_detected"; payload: Anomaly; alert?: Alert }
  | { type: "heartbeat"; payload: Record<string, never> }
  | { type: string; payload?: unknown; alert?: unknown };

function dispatch(msg: StreamMessage): void {
  const store = useDashboardStore.getState();
  switch (msg.type) {
    case "metrics_update": {
      const points = (msg.payload as { points?: MetricPoint[] } | undefined)?.points;
      if (Array.isArray(points)) store.applyMetricPoints(points);
      break;
    }
    case "anomaly_detected":
      store.addAnomaly(msg.payload as Anomaly);
      if (msg.alert) store.addAlert(msg.alert as Alert);
      break;
    case "heartbeat":
      // No-op — keeps connection alive
      break;
    default:
      break;
  }
}

export function useMetricsStream(options: { onReconnect?: () => void } = {}): void {
  const onReconnectRef = useRef(options.onReconnect);
  onReconnectRef.current = options.onReconnect;

  useEffect(() => {
    let disposed = false;
    let ws: WebSocket | null = null;
    let retryDelay = INITIAL_RETRY_DELAY_MS;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let pingTimer: ReturnType<typeof setInterval> | null = null;
    let hasConnectedBefore = false;
    const { setConnectionStatus } = useDashboardStore.getState();

    const clearPing = () => {
      if (pingTimer) clearInterval(pingTimer);
      pingTimer = null;
    };

    const scheduleReconnect = () => {
      if (disposed || retryTimer) return;
      const jitter = retryDelay * (0.8 + Math.random() * 0.4);
      retryTimer = setTimeout(() => {
        retryTimer = null;
        retryDelay = Math.min(retryDelay * 2, MAX_RETRY_DELAY_MS);
        connect();
      }, jitter);
    };

    function connect() {
      if (disposed) return;
      setConnectionStatus("connecting");
      const socket = new WebSocket(`${WS_URL}/ws/metrics`);
      ws = socket;

      socket.onopen = () => {
        retryDelay = INITIAL_RETRY_DELAY_MS; // Reset backoff on successful connection
        setConnectionStatus("connected");
        if (hasConnectedBefore) onReconnectRef.current?.();
        hasConnectedBefore = true;
        // Ping keeps the connection alive through proxies/load balancers
        clearPing();
        pingTimer = setInterval(() => {
          if (socket.readyState === WebSocket.OPEN) socket.send("ping");
        }, PING_INTERVAL_MS);
      };

      socket.onmessage = (event: MessageEvent<string>) => {
        try {
          dispatch(JSON.parse(event.data) as StreamMessage);
        } catch {
          // Malformed JSON — ignore, don't crash
        }
      };

      socket.onclose = () => {
        clearPing();
        if (disposed) return;
        setConnectionStatus("disconnected");
        scheduleReconnect();
      };

      socket.onerror = () => {
        if (disposed) return;
        setConnectionStatus("error");
        socket.close();
      };
    }

    connect();

    return () => {
      disposed = true;
      if (retryTimer) clearTimeout(retryTimer);
      clearPing();
      if (ws) {
        ws.onopen = ws.onmessage = ws.onclose = ws.onerror = null;
        ws.close();
      }
    };
  }, []);
}
