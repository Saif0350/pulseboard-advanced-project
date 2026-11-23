/*
  PRESENTATION — src/app/dashboard/page.tsx
  Next.js App Router page — the main dashboard. Renders at route: /dashboard

  The page owns data loading; each section subscribes to only the store
  slice it renders, so a 1 Hz metric tick re-renders the metric grid and
  deep-dive chart — not the incident panels or the hero.
*/
"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { useShallow } from "zustand/react/shallow";

import { useDashboardStore } from "@/application/use-cases/dashboard-store";
import {
  MetricsRepository,
  AnomalyRepository,
  AlertRepository,
} from "@/infrastructure/api/metrics-repository";
import { useMetricsStream } from "@/infrastructure/websocket/useMetricsStream";
import type { MetricName } from "@/domain/entities/metric";

import { Card } from "@/presentation/components/ui/Card";
import { Backdrop } from "@/presentation/components/layout/Backdrop";
import { SiteHeader } from "@/presentation/components/layout/SiteHeader";
import { SiteFooter } from "@/presentation/components/layout/SiteFooter";
import { OverviewHero } from "@/presentation/components/dashboard/OverviewHero";
import { MetricCard } from "@/presentation/components/dashboard/MetricCard";
import { FocusChart } from "@/presentation/components/dashboard/FocusChart";
import { AnomalyPanel } from "@/presentation/components/dashboard/AnomalyPanel";
import { AlertsPanel } from "@/presentation/components/dashboard/AlertsPanel";
import { SectionHeading } from "@/presentation/components/dashboard/SectionHeading";
import { Reveal } from "@/presentation/motion/Reveal";

const DEFAULT_FOCUS: MetricName = "cpu_usage";

// ── Sections ────────────────────────────────────────────────────────────────

function MetricsGrid({ loading, selected, onSelect }: { loading: boolean; selected: MetricName; onSelect: (m: MetricName) => void }) {
  const metrics = useDashboardStore((s) => s.metrics);
  const list = Object.values(metrics);

  if (list.length === 0) {
    return loading ? (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-busy="true" aria-label="Loading dashboard metrics">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="surface rounded-2xl p-5">
            <div className="skeleton h-9 w-32" />
            <div className="skeleton mt-5 h-7 w-24" />
            <div className="skeleton mt-4 h-12 w-full" />
          </div>
        ))}
      </div>
    ) : (
      <Card className="py-12 text-center text-muted-foreground">No metric data available.</Card>
    );
  }

  return (
    <Reveal className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {list.map((series) => (
        <div key={series.metric} data-reveal>
          <MetricCard series={series} selected={series.metric === selected} onSelect={onSelect} />
        </div>
      ))}
    </Reveal>
  );
}

function FocusSection({ selected, onSelect }: { selected: MetricName; onSelect: (m: MetricName) => void }) {
  const series = useDashboardStore((s) => s.metrics[selected]);
  const names = useDashboardStore(useShallow((s) => Object.keys(s.metrics) as MetricName[]));
  return (
    <Reveal>
      <FocusChart series={series} metrics={names} onSelect={onSelect} />
    </Reveal>
  );
}

function IncidentPanels() {
  const anomalies = useDashboardStore((s) => s.anomalies);
  const alerts = useDashboardStore((s) => s.alerts);
  return (
    <Reveal className="grid grid-cols-1 gap-5 xl:grid-cols-2" stagger={0.12}>
      <div data-reveal>
        <AnomalyPanel anomalies={anomalies} />
      </div>
      <div data-reveal>
        <AlertsPanel alerts={alerts} />
      </div>
    </Reveal>
  );
}

// ── Page ────────────────────────────────────────────────────────────────────

export default function DashboardPage() {
  const setMetrics = useDashboardStore((s) => s.setMetrics);
  const mergeAnomalies = useDashboardStore((s) => s.mergeAnomalies);
  const mergeAlerts = useDashboardStore((s) => s.mergeAlerts);
  const metricCount = useDashboardStore((s) => Object.keys(s.metrics).length);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [selected, setSelected] = useState<MetricName>(DEFAULT_FOCUS);

  // After a dropped connection, re-sync the snapshot to fill the gap
  const resync = useCallback(() => setReloadKey((k) => k + 1), []);
  useMetricsStream({ onReconnect: resync });

  useEffect(() => {
    let cancelled = false;

    async function loadDashboard() {
      setLoading(true);
      setLoadError(null);

      const results = await Promise.allSettled([
        MetricsRepository.getAllMetrics(),
        AnomalyRepository.getAnomalies(50),
        AlertRepository.getAlerts(),
      ]);

      if (cancelled) return;

      const [metricResult, anomalyResult, alertResult] = results;

      if (metricResult.status === "fulfilled") setMetrics(metricResult.value);
      if (anomalyResult.status === "fulfilled") mergeAnomalies(anomalyResult.value);
      if (alertResult.status === "fulfilled") mergeAlerts(alertResult.value);

      if (results.some((result) => result.status === "rejected")) {
        setLoadError("Some dashboard data could not be loaded.");
      }

      setLoading(false);
    }

    void loadDashboard();

    return () => {
      cancelled = true;
    };
  }, [reloadKey, setMetrics, mergeAnomalies, mergeAlerts]);

  return (
    <>
      <a
        href="#metrics"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-foreground focus:px-4 focus:py-2 focus:text-background"
      >
        Skip to live metrics
      </a>
      <Backdrop />
      <SiteHeader />

      <main className="mx-auto max-w-[1440px] px-4 text-foreground md:px-8">
        <OverviewHero loading={loading && metricCount === 0} />

        {/* Error and retry */}
        {loadError && (
          <div
            role="alert"
            className="mt-4 flex animate-slide-up flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200 backdrop-blur"
          >
            <span>{loadError}</span>
            <button
              type="button"
              onClick={() => setReloadKey((value) => value + 1)}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg border border-amber-500/40 px-3 py-1.5 font-medium transition-colors hover:bg-amber-500/15 disabled:opacity-50"
            >
              <RefreshCw size={14} className={loading ? "animate-spin" : undefined} aria-hidden="true" />
              Retry
            </button>
          </div>
        )}

        <section id="metrics" aria-labelledby="metrics-title" className="pt-20 md:pt-28">
          <SectionHeading
            id="metrics-title"
            eyebrow="01 · Live metrics"
            title="Every signal, streaming in real time"
            highlight={[4, 5]}
            description="Operational performance across monitored signals, updated every second. Select a card to inspect it in depth."
            aside={
              <span className="font-mono text-xs text-muted-foreground">
                {metricCount} metrics · 1 Hz
              </span>
            }
          />
          <MetricsGrid loading={loading} selected={selected} onSelect={setSelected} />
        </section>

        <section id="focus" aria-labelledby="focus-title" className="pt-20 md:pt-28">
          <SectionHeading
            id="focus-title"
            eyebrow="02 · Deep dive"
            title="Zoom into the pulse"
            highlight={[3]}
            description="Hover the chart to scrub through recent samples. The dashed line marks the alerting threshold when one is configured."
          />
          <FocusSection selected={selected} onSelect={setSelected} />
        </section>

        <section id="incidents" aria-labelledby="incidents-title" className="pt-20 md:pt-28">
          <SectionHeading
            id="incidents-title"
            eyebrow="03 · Incidents"
            title="Anomalies and alerts, triaged"
            highlight={[3]}
            description="Isolation Forest flags statistically unusual readings; each one raises an alert you can acknowledge or resolve."
          />
          <IncidentPanels />
        </section>
      </main>

      <SiteFooter />
    </>
  );
}
