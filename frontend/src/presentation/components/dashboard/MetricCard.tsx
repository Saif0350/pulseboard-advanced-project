"use client";

import { memo, useCallback, type CSSProperties } from "react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import type { MetricName, MetricSeries } from "@/domain/entities/metric";
import { cn, formatMetricValue, getMetricLabel } from "@/lib/utils";
import { AnimatedNumber } from "@/presentation/motion/AnimatedNumber";
import { useSpotlight } from "@/presentation/motion/useSpotlight";
import { Sparkline } from "./Sparkline";
import { BAD, GOOD, isWorsening, METRIC_META } from "./metric-meta";

interface MetricCardProps {
  series: MetricSeries;
  selected: boolean;
  onSelect: (metric: MetricName) => void;
}

function MetricCardImpl({ series, selected, onSelect }: MetricCardProps) {
  const meta = METRIC_META[series.metric];
  const Icon = meta.icon;
  const label = getMetricLabel(series.metric);
  const change = series.change_pct ?? 0;
  const flat = Math.abs(change) < 0.05;
  const worsening = !flat && isWorsening(series.metric, change);
  const trendHue = flat ? meta.hue : worsening ? BAD : GOOD;
  const { onPointerMove } = useSpotlight<HTMLButtonElement>();

  const format = useCallback((v: number) => formatMetricValue(series.metric, v), [series.metric]);

  const threshold = series.threshold_upper;
  const headroom = threshold ? Math.min(series.current / threshold, 1) : null;
  const breaching = threshold !== undefined && threshold !== null && series.current > threshold;

  return (
    <button
      type="button"
      onClick={() => onSelect(series.metric)}
      onPointerMove={onPointerMove}
      aria-pressed={selected}
      aria-label={`${label}: ${format(series.current)}. Show in deep dive.`}
      style={{ "--spot": meta.hue } as CSSProperties}
      className={cn(
        "surface spotlight group relative flex w-full flex-col rounded-2xl p-5 text-left",
        "transition-[transform,box-shadow,border-color] duration-300 ease-out hover:-translate-y-1",
        "hover:shadow-[0_24px_48px_-24px_hsl(var(--spot)/0.45)]",
        selected && "border-[hsl(var(--spot)/0.55)] shadow-[0_0_0_1px_hsl(var(--spot)/0.35),0_24px_48px_-28px_hsl(var(--spot)/0.6)]",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            className="flex h-9 w-9 items-center justify-center rounded-xl ring-1 ring-inset transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6"
            style={{ background: `hsl(${meta.hue} / 0.12)`, color: `hsl(${meta.hue})`, boxShadow: `inset 0 0 0 1px hsl(${meta.hue} / 0.22)` }}
          >
            <Icon size={18} aria-hidden="true" />
          </span>
          <span className="text-[13px] font-medium text-muted-foreground">{label}</span>
        </div>

        <span
          className="inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums"
          style={{ color: `hsl(${trendHue})`, background: `hsl(${trendHue} / 0.1)` }}
        >
          {flat ? <Minus size={12} aria-hidden="true" /> : change > 0 ? <ArrowUpRight size={12} aria-hidden="true" /> : <ArrowDownRight size={12} aria-hidden="true" />}
          {Math.abs(change).toFixed(1)}%
          <span className="sr-only">{flat ? "unchanged" : worsening ? "worsening" : "improving"}</span>
        </span>
      </div>

      <AnimatedNumber
        value={series.current}
        format={format}
        className="mt-5 font-mono text-[28px] font-semibold leading-none tracking-tight tabular-nums"
      />

      <div className="mt-4">
        <Sparkline data={series.data} hue={trendHue} label={label} />
      </div>

      <div className="mt-3 flex h-4 items-center gap-2 text-[11px] text-muted-foreground">
        {headroom !== null ? (
          <>
            <span className="relative h-1 flex-1 overflow-hidden rounded-full bg-muted">
              <span
                className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-700 ease-out"
                style={{ width: `${(headroom * 100).toFixed(1)}%`, background: `hsl(${breaching ? BAD : headroom > 0.8 ? "32 95% 58%" : meta.hue})` }}
              />
            </span>
            <span className={cn("font-mono tabular-nums", breaching && "text-rose-300")}>
              {breaching ? "over" : "limit"} {formatMetricValue(series.metric, threshold!)}
            </span>
          </>
        ) : (
          <span className="truncate">{meta.description}</span>
        )}
      </div>
    </button>
  );
}

export const MetricCard = memo(MetricCardImpl);
