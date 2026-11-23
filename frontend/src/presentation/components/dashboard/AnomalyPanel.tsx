"use client";

import { memo, useState } from "react";
import { Activity, AlertTriangle, ArrowUpRight, Check, Clock3, ShieldAlert } from "lucide-react";

import type { Anomaly } from "@/domain/entities/metric";
import { AnomalyRepository } from "@/infrastructure/api/metrics-repository";
import { useDashboardStore } from "@/application/use-cases/dashboard-store";
import { cn, formatMetricValue, formatTimestamp, getMetricLabel } from "@/lib/utils";
import { Card } from "@/presentation/components/ui/Card";
import { SeverityBadge } from "@/presentation/components/ui/Badge";
import { Spinner } from "@/presentation/components/ui/Spinner";
import { useEnter } from "@/presentation/motion/useEnter";

const VISIBLE = 5;

const severityColors = {
  low: "border-l-blue-500/80 bg-blue-500/[0.03]",
  medium: "border-l-amber-500/80 bg-amber-500/[0.03]",
  high: "border-l-orange-500/80 bg-orange-500/[0.03]",
  critical: "border-l-rose-500 bg-rose-500/[0.05]",
};

const severityIconColors = {
  low: "bg-blue-500/10 text-blue-400",
  medium: "bg-amber-500/10 text-amber-400",
  high: "bg-orange-500/10 text-orange-400",
  critical: "bg-rose-500/10 text-rose-400",
};

function AnomalyItem({ anomaly, index }: { anomaly: Anomaly; index: number }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const acknowledgeAnomaly = useDashboardStore((state) => state.acknowledgeAnomaly);
  const ref = useEnter<HTMLLIElement>(index);

  async function handleAcknowledge() {
    if (pending || anomaly.acknowledged) return;

    setPending(true);
    setError(false);

    try {
      await AnomalyRepository.acknowledgeAnomaly(anomaly.id);
      acknowledgeAnomaly(anomaly.id);
    } catch {
      setError(true);
    } finally {
      setPending(false);
    }
  }

  const [low, high] = anomaly.expected_range;

  return (
    <li
      ref={ref}
      className={cn(
        "group rounded-xl border border-border/50 border-l-[3px] p-4 transition-[background-color,border-color,opacity] duration-300 hover:border-border hover:bg-white/[0.025]",
        severityColors[anomaly.severity],
        anomaly.acknowledged && "opacity-70",
      )}
    >
      <div className="flex items-start gap-3">
        <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-105", severityIconColors[anomaly.severity])}>
          <Activity size={19} aria-hidden="true" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold">{getMetricLabel(anomaly.metric)}</span>
            <SeverityBadge severity={anomaly.severity} />
            {anomaly.acknowledged && (
              <span className="inline-flex items-center gap-1 text-xs text-emerald-400">
                <Check size={12} aria-hidden="true" />
                Acknowledged
              </span>
            )}
          </div>

          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{anomaly.description}</p>

          <dl className="mt-3 grid grid-cols-3 gap-2 rounded-lg bg-background/40 p-2.5 font-mono text-[11px]">
            <div>
              <dt className="text-muted-foreground">Observed</dt>
              <dd className="mt-0.5 font-medium text-foreground">{formatMetricValue(anomaly.metric, anomaly.observed_value)}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Expected</dt>
              <dd className="mt-0.5 truncate font-medium text-foreground">
                {formatMetricValue(anomaly.metric, low)}–{formatMetricValue(anomaly.metric, high)}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Confidence</dt>
              <dd className="mt-0.5 flex items-center gap-1.5 font-medium text-foreground">
                {Math.round(anomaly.confidence * 100)}%
                <span className="relative hidden h-1 flex-1 overflow-hidden rounded-full bg-muted sm:block" aria-hidden="true">
                  <span className="absolute inset-y-0 left-0 rounded-full bg-brand" style={{ width: `${anomaly.confidence * 100}%` }} />
                </span>
              </dd>
            </div>
          </dl>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <time dateTime={anomaly.detected_at} className="inline-flex items-center gap-1.5 text-xs text-muted-foreground" title={formatTimestamp(anomaly.detected_at, "full")}>
              <Clock3 size={13} aria-hidden="true" />
              {formatTimestamp(anomaly.detected_at, "full")}
            </time>

            {!anomaly.acknowledged && (
              <button
                type="button"
                disabled={pending}
                onClick={handleAcknowledge}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background/50 px-3 py-1.5 text-xs font-medium transition-all hover:border-emerald-500/40 hover:bg-emerald-500/10 hover:text-emerald-300 active:scale-[0.97] disabled:opacity-50"
              >
                {pending ? <Spinner className="h-3 w-3 border" /> : <Check size={13} aria-hidden="true" />}
                {pending ? "Updating..." : "Acknowledge"}
              </button>
            )}
          </div>

          {error && (
            <p role="alert" className="mt-2 text-xs text-rose-400">
              Unable to acknowledge this anomaly. Please retry.
            </p>
          )}
        </div>
      </div>
    </li>
  );
}

function AnomalyPanelImpl({ anomalies }: { anomalies: Anomaly[] }) {
  const unacknowledged = anomalies.filter((a) => !a.acknowledged).length;

  return (
    <Card className="h-full overflow-hidden p-0">
      <div className="flex items-center justify-between border-b border-border/50 p-5">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-orange-500/10 p-2.5 text-orange-400">
            <ShieldAlert size={20} aria-hidden="true" />
          </div>

          <div>
            <h3 className="text-base font-semibold">Recent Anomalies</h3>
            <p className="text-xs text-muted-foreground">AI-detected unusual activity</p>
          </div>
        </div>

        <span className="rounded-full bg-orange-500/10 px-3 py-1 font-mono text-xs font-semibold text-orange-400">
          {unacknowledged} new
        </span>
      </div>

      {anomalies.length === 0 ? (
        <div className="px-4 py-14 text-center">
          <AlertTriangle size={28} className="mx-auto mb-3 text-muted-foreground" aria-hidden="true" />
          <p className="text-sm text-muted-foreground">No anomalies detected</p>
          <p className="mt-1 text-xs text-muted-foreground/70">The detector is learning the baseline — this fills in automatically.</p>
        </div>
      ) : (
        <ul className="space-y-3 p-4" aria-live="polite" aria-relevant="additions">
          {anomalies.slice(0, VISIBLE).map((anomaly, i) => (
            <AnomalyItem key={anomaly.id} anomaly={anomaly} index={i} />
          ))}
        </ul>
      )}

      {anomalies.length > VISIBLE && (
        <div className="border-t border-border/50 px-5 py-3">
          <span className="inline-flex items-center gap-2 text-xs text-muted-foreground">
            <ArrowUpRight size={14} aria-hidden="true" />
            Showing {VISIBLE} of {anomalies.length} recent anomalies
          </span>
        </div>
      )}
    </Card>
  );
}

export const AnomalyPanel = memo(AnomalyPanelImpl);
