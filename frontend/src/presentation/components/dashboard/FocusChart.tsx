/*
  <FocusChart> — the "deep dive" panel for the selected metric.
  Hand-rolled SVG (no chart library): the plot scales with
  preserveAspectRatio="none" + non-scaling strokes, while text and the
  tooltip are HTML overlays positioned in %, so they never distort.
*/
"use client";

import { useCallback, useId, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import type { MetricName, MetricSeries } from "@/domain/entities/metric";
import { cn, formatMetricValue, formatTimestamp, getMetricLabel } from "@/lib/utils";
import { AnimatedNumber } from "@/presentation/motion/AnimatedNumber";
import { gsap, MOTION_OK, useGSAP } from "@/presentation/motion/gsap";
import { METRIC_META } from "./metric-meta";

const W = 1000;
const H = 300;
const PAD_TOP = 16;
const PAD_BOTTOM = 8;

interface FocusChartProps {
  series: MetricSeries | undefined;
  metrics: MetricName[];
  onSelect: (metric: MetricName) => void;
}

export function FocusChart({ series, metrics, onSelect }: FocusChartProps) {
  const gradientId = useId();
  const plotRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);

  const metric = series?.metric;
  const meta = metric ? METRIC_META[metric] : null;
  const data = series?.data ?? [];

  const model = useMemo(() => {
    if (data.length < 2) return null;
    const values = data.map((p) => p.value);
    let min = Math.min(...values);
    let max = Math.max(...values);
    const avg = values.reduce((a, b) => a + b, 0) / values.length;
    const threshold = series?.threshold_upper ?? null;
    // Pull the threshold into view only when it's reasonably close
    const showThreshold = threshold !== null && threshold <= max * 1.35;
    if (showThreshold) max = Math.max(max, threshold!);
    const pad = (max - min) * 0.12 || 1;
    min = Math.max(0, min - pad);
    max += pad;
    const y = (v: number) => PAD_TOP + (1 - (v - min) / (max - min)) * (H - PAD_TOP - PAD_BOTTOM);
    const x = (i: number) => (i / (values.length - 1)) * W;
    const line = values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");
    return {
      line,
      area: `${line}L${W},${H}L0,${H}Z`,
      stats: { min: Math.min(...values), max: Math.max(...values), avg },
      threshold: showThreshold ? { value: threshold!, top: (y(threshold!) / H) * 100 } : null,
      ticks: [max - pad * 0.5, (max + min) / 2, min + pad * 0.5].map((v) => ({ v, top: (y(v) / H) * 100 })),
      point: (i: number) => ({ left: (x(i) / W) * 100, top: (y(values[i]) / H) * 100 }),
    };
  }, [data, series?.threshold_upper]);

  // Cross-fade the plot whenever the focused metric changes (or first data arrives)
  const hasModel = model !== null;
  useGSAP(
    () => {
      if (!hasModel) return;
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        gsap.fromTo("[data-plot]", { autoAlpha: 0, scaleY: 0.92, transformOrigin: "50% 100%" }, { autoAlpha: 1, scaleY: 1, duration: 0.7, ease: "expo.out" });
        gsap.fromTo("[data-stat]", { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, stagger: 0.05, duration: 0.5 });
      });
    },
    { dependencies: [metric, hasModel], scope: panelRef, revertOnUpdate: true },
  );

  const onPointerMove = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      const rect = plotRef.current?.getBoundingClientRect();
      if (!rect || data.length < 2) return;
      const ratio = Math.min(Math.max((e.clientX - rect.left) / rect.width, 0), 1);
      setHover(Math.round(ratio * (data.length - 1)));
    },
    [data.length],
  );

  const format = useCallback((v: number) => (metric ? formatMetricValue(metric, v) : "—"), [metric]);
  const hovered = hover !== null && model && data[hover] ? { ...model.point(hover), p: data[hover] } : null;

  return (
    <div ref={panelRef} className="surface overflow-hidden rounded-3xl" style={meta ? ({ "--spot": meta.hue } as CSSProperties) : undefined}>
      {/* Metric switcher */}
      <div className="flex gap-1.5 overflow-x-auto border-b border-border/60 p-3 [scrollbar-width:none]" role="tablist" aria-label="Metric to inspect">
        {metrics.map((m) => {
          const M = METRIC_META[m];
          const active = m === metric;
          return (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSelect(m)}
              className={cn(
                "inline-flex shrink-0 items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
                active ? "bg-secondary text-foreground shadow-[inset_0_0_0_1px_hsl(var(--spot)/0.4)]" : "text-muted-foreground hover:bg-secondary/50 hover:text-foreground",
              )}
            >
              <M.icon size={14} style={{ color: `hsl(${M.hue})` }} aria-hidden="true" />
              {getMetricLabel(m)}
            </button>
          );
        })}
      </div>

      <div className="grid gap-6 p-5 md:p-7 lg:grid-cols-[1fr_220px]">
        <div className="min-w-0">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="eyebrow" style={meta ? { color: `hsl(${meta.hue})` } : undefined}>
                {metric ? getMetricLabel(metric) : "No metric"}
              </p>
              {metric && series ? (
                <AnimatedNumber key={metric} value={series.current} format={format} className="mt-2 block font-mono text-4xl font-semibold tracking-tight tabular-nums md:text-5xl" />
              ) : (
                <span className="mt-2 block font-mono text-4xl">—</span>
              )}
              {meta && <p className="mt-1.5 text-sm text-muted-foreground">{meta.description}</p>}
            </div>
            <p className="font-mono text-[11px] text-muted-foreground">
              Last {data.length} samples · 1 Hz
            </p>
          </div>

          <div
            ref={plotRef}
            className="relative h-[220px] touch-none select-none md:h-[300px]"
            onPointerMove={onPointerMove}
            onPointerLeave={() => setHover(null)}
            role="img"
            aria-label={metric && model ? `${getMetricLabel(metric)} over the last ${data.length} seconds. Min ${format(model.stats.min)}, max ${format(model.stats.max)}.` : "Waiting for data"}
          >
            {!model ? (
              <div className="skeleton absolute inset-0 opacity-40" />
            ) : (
              <>
                {model.ticks.map((t, i) => (
                  <div key={i} className="pointer-events-none absolute inset-x-0 border-t border-dashed border-border/50" style={{ top: `${t.top}%` }}>
                    <span className="absolute -top-2.5 right-0 bg-card/80 pl-2 font-mono text-[10px] text-muted-foreground">{format(t.v)}</span>
                  </div>
                ))}

                <svg data-plot viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
                  <defs>
                    <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
                      <stop offset="0%" stopColor="hsl(var(--spot))" stopOpacity="0.32" />
                      <stop offset="100%" stopColor="hsl(var(--spot))" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <path d={model.area} fill={`url(#${gradientId})`} />
                  <path d={model.line} fill="none" stroke="hsl(var(--spot))" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                </svg>

                {model.threshold && (
                  <div className="pointer-events-none absolute inset-x-0 border-t border-rose-400/70" style={{ top: `${model.threshold.top}%` }}>
                    <span className="absolute -top-5 left-0 rounded bg-rose-500/15 px-1.5 py-0.5 font-mono text-[10px] text-rose-300">
                      threshold {format(model.threshold.value)}
                    </span>
                  </div>
                )}

                {hovered && (
                  <>
                    <div className="pointer-events-none absolute inset-y-0 w-px bg-foreground/25" style={{ left: `${hovered.left}%` }} />
                    <div
                      className="pointer-events-none absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background"
                      style={{ left: `${hovered.left}%`, top: `${hovered.top}%`, background: "hsl(var(--spot))", boxShadow: "0 0 0 4px hsl(var(--spot) / 0.25)" }}
                    />
                    <div
                      className={cn(
                        "pointer-events-none absolute top-2 z-10 rounded-xl border border-border/70 bg-background/90 px-3 py-2 shadow-xl backdrop-blur",
                        hovered.left > 70 ? "-translate-x-[calc(100%+12px)]" : "translate-x-3",
                      )}
                      style={{ left: `${hovered.left}%` }}
                    >
                      <p className="font-mono text-sm font-semibold tabular-nums">{format(hovered.p.value)}</p>
                      <p className="font-mono text-[10px] text-muted-foreground">{formatTimestamp(hovered.p.timestamp)}</p>
                    </div>
                  </>
                )}
              </>
            )}
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-3 self-start sm:grid-cols-4 lg:grid-cols-1">
          {[
            { k: "Current", v: series?.current },
            { k: "Average", v: model?.stats.avg },
            { k: "Peak", v: model?.stats.max },
            { k: "Low", v: model?.stats.min },
          ].map(({ k, v }) => (
            <div key={k} data-stat className="rounded-2xl border border-border/60 bg-background/40 p-4">
              <dt className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">{k}</dt>
              <dd className="mt-1.5 font-mono text-lg font-semibold tabular-nums">{v !== undefined ? format(v) : "—"}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
