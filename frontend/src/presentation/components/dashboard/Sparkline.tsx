"use client";

import { memo, useId, useMemo, useRef } from "react";
import type { MetricPoint } from "@/domain/entities/metric";
import { gsap, MOTION_OK, useGSAP } from "@/presentation/motion/gsap";

interface SparklineProps {
  data: MetricPoint[];
  /** HSL triplet, e.g. "152 69% 52%" */
  hue: string;
  label: string;
  points?: number;
}

const W = 100;
const H = 40;

function SparklineImpl({ data, hue, label, points = 40 }: SparklineProps) {
  const gradientId = useId();
  const lineRef = useRef<SVGPathElement>(null);

  const { line, area } = useMemo(() => {
    const values = data.slice(-points).map((p) => p.value);
    if (values.length < 2) return { line: "", area: "" };
    let min = Infinity;
    let max = -Infinity;
    for (const v of values) {
      if (v < min) min = v;
      if (v > max) max = v;
    }
    const range = max - min || 1;
    const coords = values.map((v, i) => [
      (i / (values.length - 1)) * W,
      H - 4 - ((v - min) / range) * (H - 10),
    ]);
    const d = coords.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(2)},${y.toFixed(2)}`).join("");
    return { line: d, area: `${d}L${W},${H}L0,${H}Z` };
  }, [data, points]);

  // Draw-on animation the first time a line exists
  const hasLine = line !== "";
  useGSAP(
    () => {
      const path = lineRef.current;
      if (!path) return;
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        gsap.fromTo(
          path,
          { strokeDasharray: 400, strokeDashoffset: 400 },
          { strokeDashoffset: 0, duration: 1.6, ease: "power2.inOut", clearProps: "strokeDasharray,strokeDashoffset" },
        );
      });
    },
    { dependencies: [hasLine] },
  );

  if (!hasLine) return <div className="skeleton h-12 w-full opacity-40" aria-hidden="true" />;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-12 w-full overflow-visible" role="img" aria-label={`${label} recent trend`}>
      <defs>
        <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={`hsl(${hue})`} stopOpacity="0.28" />
          <stop offset="100%" stopColor={`hsl(${hue})`} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gradientId})`} />
      <path
        ref={lineRef}
        d={line}
        fill="none"
        stroke={`hsl(${hue})`}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

export const Sparkline = memo(SparklineImpl);
