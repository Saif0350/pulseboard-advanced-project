/*
  <AnimatedNumber> — tweens between values by writing textContent directly.
  React renders the initial string once and never touches the node again,
  so a live value ticking every second costs zero React reconciliation.
*/
"use client";

import { useRef, useState } from "react";
import { gsap, prefersReducedMotion, useGSAP } from "./gsap";

interface AnimatedNumberProps {
  value: number;
  format: (value: number) => string;
  /** Start value on first mount (e.g. 0 for a count-up). Defaults to `value`. */
  from?: number;
  duration?: number;
  className?: string;
}

export function AnimatedNumber({ value, format, from, duration = 0.8, className }: AnimatedNumberProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const tweened = useRef({ v: from ?? value });
  const formatRef = useRef(format);
  formatRef.current = format;
  // Rendered once; afterwards GSAP owns the text node.
  const [initial] = useState(() => format(from ?? value));

  useGSAP(
    () => {
      const el = ref.current;
      if (!el || !Number.isFinite(value)) {
        if (el) el.textContent = formatRef.current(value);
        return;
      }
      if (prefersReducedMotion()) {
        tweened.current.v = value;
        el.textContent = formatRef.current(value);
        return;
      }
      gsap.to(tweened.current, {
        v: value,
        duration,
        ease: "power2.out",
        overwrite: true,
        onUpdate: () => {
          el.textContent = formatRef.current(tweened.current.v);
        },
      });
    },
    { dependencies: [value] },
  );

  return (
    <span ref={ref} className={className} suppressHydrationWarning>
      {initial}
    </span>
  );
}
