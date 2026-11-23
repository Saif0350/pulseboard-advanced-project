/*
  PRESENTATION — src/presentation/components/ui/ConnectionStatus.tsx
  Shows a live/disconnected dot in the top bar.
*/
"use client";
import { cn } from "@/lib/utils";
import type { ConnectionStatus } from "@/domain/entities/metric";

const label: Record<ConnectionStatus, string> = {
  connecting:   "Connecting…",
  connected:    "Live",
  disconnected: "Reconnecting…",
  error:        "Connection error",
};

const dotColor: Record<ConnectionStatus, string> = {
  connecting:   "bg-amber-400",
  connected:    "bg-emerald-400",
  disconnected: "bg-orange-400",
  error:        "bg-rose-500",
};

interface Props { status: ConnectionStatus }

export function ConnectionStatus({ status }: Props) {
  const animated = status !== "error";
  return (
    <div role="status" aria-live="polite" className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
      <span className="relative flex h-2 w-2" aria-hidden="true">
        {animated && <span className={cn("absolute inline-flex h-full w-full animate-ping-slow rounded-full opacity-60", dotColor[status])} />}
        <span className={cn("relative inline-flex h-2 w-2 rounded-full", dotColor[status])} />
      </span>
      <span className={cn(status === "connected" && "text-emerald-300")}>{label[status]}</span>
    </div>
  );
}
