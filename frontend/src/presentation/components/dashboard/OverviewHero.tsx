/*
  <OverviewHero> — top-of-page status summary.
  - Live headline derived from alerts + connection (word-split reveal)
  - ECG pulse trace tinted by system status
  - KPI tiles with count-up numbers
  - Scroll parallax: hero content drifts up and fades as you scroll past
*/
"use client";

import { useRef, type CSSProperties } from "react";
import { ArrowDown, BellRing, ShieldAlert, Server, Wifi, type LucideIcon } from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import { useDashboardStore } from "@/application/use-cases/dashboard-store";
import type { ConnectionStatus, SystemStatus } from "@/domain/entities/metric";
import { cn } from "@/lib/utils";
import { AnimatedNumber } from "@/presentation/motion/AnimatedNumber";
import { SplitHeading } from "@/presentation/motion/SplitHeading";
import { gsap, MOTION_OK, useGSAP } from "@/presentation/motion/gsap";
import { useMagnetic } from "@/presentation/motion/useMagnetic";
import { useSpotlight } from "@/presentation/motion/useSpotlight";

const STATUS_COPY: Record<SystemStatus | "offline", { headline: string; highlight: number[]; sub: string; hue: string }> = {
  operational: {
    headline: "All systems operational",
    highlight: [2],
    sub: "Every monitored signal is within its expected range. PulseBoard is watching continuously.",
    hue: "152 69% 52%",
  },
  degraded: {
    headline: "Some signals need attention",
    highlight: [3, 4],
    sub: "The anomaly detector has raised active alerts. Review incidents below to triage.",
    hue: "38 92% 58%",
  },
  outage: {
    headline: "Critical incident in progress",
    highlight: [0],
    sub: "At least one critical alert is active. Investigate the incident feed immediately.",
    hue: "350 89% 64%",
  },
  offline: {
    headline: "Reconnecting to the live stream",
    highlight: [3, 4],
    sub: "The real-time feed dropped. Data shown may be stale until the connection recovers.",
    hue: "32 95% 58%",
  },
};

function deriveStatus(connection: ConnectionStatus, activeCritical: number, active: number): SystemStatus | "offline" {
  if (connection === "disconnected" || connection === "error") return "offline";
  if (activeCritical > 0) return "outage";
  if (active > 0) return "degraded";
  return "operational";
}

const intFormat = (v: number) => Math.round(v).toLocaleString();

function KpiTile({ icon: Icon, label, value, hint, hue }: { icon: LucideIcon; label: string; value: number | string; hint: string; hue: string }) {
  const { onPointerMove } = useSpotlight<HTMLDivElement>();
  return (
    <div
      data-kpi
      onPointerMove={onPointerMove}
      style={{ "--spot": hue } as CSSProperties}
      className="gsap-init surface spotlight rounded-2xl p-5 transition-transform duration-300 hover:-translate-y-0.5"
    >
      <div className="flex items-center justify-between text-muted-foreground">
        <span className="text-[13px] font-medium">{label}</span>
        <span className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ background: `hsl(${hue} / 0.12)`, color: `hsl(${hue})` }}>
          <Icon size={16} aria-hidden="true" />
        </span>
      </div>
      <p className="mt-4 font-mono text-3xl font-semibold capitalize tracking-tight tabular-nums">
        {typeof value === "number" ? <AnimatedNumber value={value} from={0} format={intFormat} duration={1.2} /> : value}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}

export function OverviewHero({ loading }: { loading: boolean }) {
  const root = useRef<HTMLElement>(null);
  const primaryCta = useMagnetic<HTMLAnchorElement>(0.25);
  const secondaryCta = useMagnetic<HTMLAnchorElement>(0.25);

  const { connection, activeAlerts, activeCritical, anomalyCount, newAnomalies, metricCount } = useDashboardStore(
    useShallow((s) => {
      let active = 0;
      let critical = 0;
      for (const a of s.alerts) {
        if (a.status === "active") {
          active++;
          if (a.severity === "critical") critical++;
        }
      }
      return {
        connection: s.connectionStatus,
        activeAlerts: active,
        activeCritical: critical,
        anomalyCount: s.anomalies.length,
        newAnomalies: s.anomalies.reduce((n, a) => n + (a.acknowledged ? 0 : 1), 0),
        metricCount: Object.keys(s.metrics).length,
      };
    }),
  );

  const status = loading ? "operational" : deriveStatus(connection, activeCritical, activeAlerts);
  const copy = STATUS_COPY[status];

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const tl = gsap.timeline({ defaults: { ease: "expo.out" } });
        tl.fromTo("[data-hero-fade]", { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 1.1, stagger: 0.08 }, 0.15)
          .fromTo("[data-ecg]", { autoAlpha: 0, scaleX: 0.6 }, { autoAlpha: 1, scaleX: 1, duration: 1.4 }, 0.2)
          .fromTo("[data-kpi]", { autoAlpha: 0, y: 32 }, { autoAlpha: 1, y: 0, duration: 1, stagger: 0.08, clearProps: "transform" }, 0.35);

        // Parallax: content drifts up/fades as the hero scrolls away
        gsap.to("[data-hero-content]", {
          yPercent: -14,
          autoAlpha: 0.35,
          ease: "none",
          scrollTrigger: { trigger: root.current, start: "top top", end: "bottom top", scrub: true },
        });
      });
      mm.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set("[data-hero-fade], [data-ecg], [data-kpi]", { autoAlpha: 1 });
      });
    },
    { scope: root },
  );

  return (
    <section ref={root} id="overview" aria-labelledby="overview-title" className="relative pb-6 pt-10 md:pt-16">
      <div data-hero-content className="grid gap-10 lg:grid-cols-[1.15fr_1fr] lg:items-end">
        <div>
          <p data-hero-fade className="gsap-init eyebrow inline-flex items-center gap-2 rounded-full border border-brand/25 bg-brand/10 px-3 py-1">
            <span className="h-1.5 w-1.5 rounded-full bg-brand" aria-hidden="true" />
            Real-time operations intelligence
          </p>

          <SplitHeading
            id="overview-title"
            as="h1"
            trigger="mount"
            delay={0.1}
            text={copy.headline}
            highlight={copy.highlight}
            className="mt-6 max-w-[16ch] text-4xl font-semibold leading-[1.04] tracking-[-0.035em] sm:text-5xl lg:text-6xl xl:text-7xl"
          />

          <p data-hero-fade className="gsap-init mt-6 max-w-xl text-base leading-relaxed text-muted-foreground md:text-lg">
            {copy.sub}
          </p>

          <div data-hero-fade className="gsap-init mt-8 flex flex-wrap items-center gap-3">
            <a
              ref={primaryCta}
              href="#metrics"
              className="group inline-flex items-center gap-2 rounded-full bg-foreground px-5 py-2.5 text-sm font-semibold text-background shadow-[0_8px_30px_-8px_hsl(var(--brand)/0.6)] transition-colors hover:bg-white"
            >
              Explore live metrics
              <ArrowDown size={16} className="transition-transform duration-300 group-hover:translate-y-0.5" aria-hidden="true" />
            </a>
            <a
              ref={secondaryCta}
              href="#incidents"
              className="inline-flex items-center gap-2 rounded-full border border-border bg-card/60 px-5 py-2.5 text-sm font-medium backdrop-blur transition-colors hover:border-muted-foreground/50"
            >
              View incidents
              {activeAlerts > 0 && (
                <span className="rounded-full bg-rose-500/15 px-2 py-0.5 font-mono text-[11px] text-rose-300">{activeAlerts}</span>
              )}
            </a>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          <KpiTile icon={BellRing} label="Active alerts" value={activeAlerts} hint="Unresolved incidents" hue="350 89% 64%" />
          <KpiTile icon={ShieldAlert} label="Anomalies" value={anomalyCount} hint={`${newAnomalies} awaiting review`} hue="32 95% 58%" />
          <KpiTile icon={Server} label="Signals" value={metricCount} hint="Streams monitored" hue="217 91% 62%" />
          <KpiTile
            icon={Wifi}
            label="Stream"
            value={connection === "connected" ? "Live" : connection}
            hint="Real-time WebSocket feed"
            hue={connection === "connected" ? "152 69% 52%" : "38 92% 58%"}
          />
        </div>
      </div>

      {/* ECG trace — color follows system status */}
      <div data-ecg className="gsap-init relative mt-12 h-16 origin-left md:mt-16" aria-hidden="true">
        <svg viewBox="0 0 1200 64" preserveAspectRatio="none" className="h-full w-full">
          <defs>
            <linearGradient id="ecg-fade" x1="0" x2="1">
              <stop offset="0" stopColor={`hsl(${copy.hue})`} stopOpacity="0" />
              <stop offset="0.5" stopColor={`hsl(${copy.hue})`} stopOpacity="1" />
              <stop offset="1" stopColor={`hsl(${copy.hue})`} stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d="M0 32 H300 l12 -6 l10 6 h40 l10 -26 l14 52 l12 -38 l10 12 h60 l14 -8 l12 8 H700 l12 -6 l10 6 h40 l10 -26 l14 52 l12 -38 l10 12 h60 l14 -8 l12 8 H1200"
            fill="none"
            stroke="url(#ecg-fade)"
            strokeWidth="2"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
            className={cn("animate-ecg transition-[stroke] duration-700")}
            strokeDasharray="160 40"
            style={{ filter: `drop-shadow(0 0 6px hsl(${copy.hue} / 0.6))` }}
          />
        </svg>
      </div>
    </section>
  );
}
