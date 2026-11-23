/*
  PRESENTATION — src/presentation/components/ui/Badge.tsx
  Reusable severity / status badges used on anomaly and alert cards.
*/

import { cn } from "@/lib/utils";
import type { AnomalySeverity, AlertStatus } from "@/domain/entities/metric";

const severityStyles: Record<AnomalySeverity, string> = {
  low:      "bg-blue-500/10 text-blue-300 ring-blue-500/25",
  medium:   "bg-amber-500/10 text-amber-300 ring-amber-500/25",
  high:     "bg-orange-500/10 text-orange-300 ring-orange-500/25",
  critical: "bg-rose-500/10 text-rose-300 ring-rose-500/30",
};

const severityDot: Record<AnomalySeverity, string> = {
  low: "bg-blue-400",
  medium: "bg-amber-400",
  high: "bg-orange-400",
  critical: "bg-rose-400",
};

const statusStyles: Record<AlertStatus, string> = {
  active:       "bg-rose-500/10 text-rose-300 ring-rose-500/25",
  acknowledged: "bg-amber-500/10 text-amber-300 ring-amber-500/25",
  resolved:     "bg-emerald-500/10 text-emerald-300 ring-emerald-500/25",
};

const base =
  "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.12em] ring-1 ring-inset";

interface SeverityBadgeProps {
  severity: AnomalySeverity;
  className?: string;
}

interface StatusBadgeProps {
  status: AlertStatus;
  className?: string;
}

export function SeverityBadge({ severity, className }: SeverityBadgeProps) {
  return (
    <span className={cn(base, severityStyles[severity], className)}>
      <span className="relative flex h-1.5 w-1.5" aria-hidden="true">
        {severity === "critical" && (
          <span className={cn("absolute inline-flex h-full w-full animate-ping-slow rounded-full opacity-75", severityDot[severity])} />
        )}
        <span className={cn("relative inline-flex h-1.5 w-1.5 rounded-full", severityDot[severity])} />
      </span>
      {severity}
    </span>
  );
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  return <span className={cn(base, statusStyles[status], className)}>{status}</span>;
}
