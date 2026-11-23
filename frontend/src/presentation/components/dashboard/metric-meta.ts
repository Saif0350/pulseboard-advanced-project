import {
  Activity,
  CircleDollarSign,
  Cpu,
  Gauge,
  MemoryStick,
  OctagonAlert,
  Timer,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { MetricName } from "@/domain/entities/metric";

export interface MetricMeta {
  icon: LucideIcon;
  /** HSL triplet used for the card's accent + spotlight. */
  hue: string;
  /** True when a rising value is bad (CPU, errors, latency…). */
  higherIsWorse: boolean;
  description: string;
}

export const METRIC_META: Record<MetricName, MetricMeta> = {
  cpu_usage:       { icon: Cpu,              hue: "217 91% 62%", higherIsWorse: true,  description: "Compute saturation across the fleet" },
  memory_usage:    { icon: MemoryStick,      hue: "262 83% 68%", higherIsWorse: true,  description: "Resident memory pressure" },
  request_rate:    { icon: Activity,         hue: "189 94% 50%", higherIsWorse: false, description: "Incoming requests per second" },
  error_rate:      { icon: OctagonAlert,     hue: "350 89% 64%", higherIsWorse: true,  description: "Share of requests failing" },
  latency_p99:     { icon: Timer,            hue: "32 95% 58%",  higherIsWorse: true,  description: "Tail latency, 99th percentile" },
  throughput:      { icon: Gauge,            hue: "172 66% 50%", higherIsWorse: false, description: "Requests completed per second" },
  revenue_per_min: { icon: CircleDollarSign, hue: "152 69% 52%", higherIsWorse: false, description: "Gross revenue velocity" },
  active_users:    { icon: Users,            hue: "199 89% 60%", higherIsWorse: false, description: "Concurrent signed-in users" },
};

export const GOOD = "152 69% 52%";
export const BAD = "350 89% 64%";

/** Is this change a regression for the metric? */
export function isWorsening(metric: MetricName, changePct: number): boolean {
  return METRIC_META[metric].higherIsWorse ? changePct > 0 : changePct < 0;
}
