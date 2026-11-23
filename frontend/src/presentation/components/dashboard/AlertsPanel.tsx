"use client";

import { memo, useState } from "react";
import { ArrowUpRight, BellRing, CheckCircle2, CircleAlert, Clock3, ShieldCheck } from "lucide-react";

import type { Alert } from "@/domain/entities/metric";
import { AlertRepository } from "@/infrastructure/api/metrics-repository";
import { useDashboardStore } from "@/application/use-cases/dashboard-store";
import { cn, formatTimestamp } from "@/lib/utils";
import { Card } from "@/presentation/components/ui/Card";
import { SeverityBadge, StatusBadge } from "@/presentation/components/ui/Badge";
import { Spinner } from "@/presentation/components/ui/Spinner";
import { useEnter } from "@/presentation/motion/useEnter";

const VISIBLE = 5;

const severityColors = {
  low: "border-l-blue-500/80",
  medium: "border-l-amber-500/80",
  high: "border-l-orange-500/80",
  critical: "border-l-rose-500",
};

const iconColors = {
  low: "bg-blue-500/10 text-blue-400",
  medium: "bg-amber-500/10 text-amber-400",
  high: "bg-orange-500/10 text-orange-400",
  critical: "bg-rose-500/10 text-rose-400",
};

function AlertItem({ alert, index }: { alert: Alert; index: number }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const updateAlertStatus = useDashboardStore((state) => state.updateAlertStatus);
  const ref = useEnter<HTMLLIElement>(index);

  async function handleResolve() {
    if (pending) return;

    setPending(true);
    setError(false);

    try {
      await AlertRepository.resolveAlert(alert.id);
      updateAlertStatus(alert.id, "resolved");
    } catch {
      setError(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <li
      ref={ref}
      className={cn(
        "group rounded-xl border border-border/50 border-l-[3px] bg-card/40 p-4 transition-colors duration-300 hover:bg-white/[0.025]",
        severityColors[alert.severity],
      )}
    >
      <div className="flex items-start gap-3">
        <div className={cn("relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", iconColors[alert.severity])}>
          {alert.severity === "critical" && (
            <span className="absolute inset-0 animate-ping-slow rounded-xl bg-rose-500/20" aria-hidden="true" />
          )}
          <CircleAlert size={19} aria-hidden="true" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-sm font-semibold">{alert.title}</h4>
            <SeverityBadge severity={alert.severity} />
          </div>

          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{alert.message}</p>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={alert.status} />
              <time dateTime={alert.triggered_at} className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <Clock3 size={13} aria-hidden="true" />
                {formatTimestamp(alert.triggered_at, "full")}
              </time>
            </div>

            <button
              type="button"
              disabled={pending}
              onClick={handleResolve}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300 transition-all hover:bg-emerald-500/20 hover:shadow-[0_0_20px_-6px_rgb(16_185_129/0.6)] active:scale-[0.97] disabled:opacity-50"
            >
              {pending ? <Spinner className="h-3 w-3 border border-emerald-400/30 border-t-emerald-300" /> : <CheckCircle2 size={14} aria-hidden="true" />}
              {pending ? "Resolving..." : "Resolve Alert"}
            </button>
          </div>

          {error && (
            <p role="alert" className="mt-2 text-xs text-rose-400">
              Unable to resolve this alert. Please retry.
            </p>
          )}
        </div>
      </div>
    </li>
  );
}

function AlertsPanelImpl({ alerts }: { alerts: Alert[] }) {
  const activeAlerts = alerts.filter((a) => a.status === "active");
  const unresolvedAlerts = alerts.filter((a) => a.status !== "resolved");

  return (
    <Card className="h-full overflow-hidden p-0">
      <div className="flex items-center justify-between border-b border-border/50 p-5">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-rose-500/10 p-2.5 text-rose-400">
            <BellRing size={20} aria-hidden="true" />
          </div>

          <div>
            <h3 className="text-base font-semibold">Active Alerts</h3>
            <p className="text-xs text-muted-foreground">Incidents requiring attention</p>
          </div>
        </div>

        <span className="rounded-full bg-rose-500/10 px-3 py-1 font-mono text-xs font-semibold text-rose-400">
          {activeAlerts.length} active
        </span>
      </div>

      {unresolvedAlerts.length === 0 ? (
        <div className="px-4 py-14 text-center">
          <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/10">
            <ShieldCheck size={26} className="text-emerald-400" aria-hidden="true" />
          </span>
          <p className="text-sm font-medium">All alerts resolved</p>
          <p className="mt-1 text-xs text-muted-foreground">No incidents currently require attention.</p>
        </div>
      ) : (
        <ul className="space-y-3 p-4" aria-live="polite" aria-relevant="additions">
          {unresolvedAlerts.slice(0, VISIBLE).map((alert, i) => (
            <AlertItem key={alert.id} alert={alert} index={i} />
          ))}
        </ul>
      )}

      {unresolvedAlerts.length > VISIBLE && (
        <div className="border-t border-border/50 px-5 py-3">
          <span className="inline-flex items-center gap-2 text-xs text-muted-foreground">
            <ArrowUpRight size={14} aria-hidden="true" />
            Showing {VISIBLE} of {unresolvedAlerts.length} unresolved alerts
          </span>
        </div>
      )}
    </Card>
  );
}

export const AlertsPanel = memo(AlertsPanelImpl);
