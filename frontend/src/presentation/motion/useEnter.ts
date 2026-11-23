/*
  useEnter — one-shot entrance for list items that arrive live (e.g. a new
  anomaly pushed over the WebSocket). Runs once on mount only.
*/
"use client";

import { useRef } from "react";
import { gsap, MOTION_OK, useGSAP } from "./gsap";

export function useEnter<T extends HTMLElement>(index = 0) {
  const ref = useRef<T>(null);
  useGSAP(
    () => {
      const el = ref.current;
      if (!el) return;
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        gsap.from(el, {
          autoAlpha: 0,
          x: -16,
          duration: 0.6,
          delay: Math.min(index, 6) * 0.05,
          ease: "power3.out",
          clearProps: "transform,opacity,visibility",
        });
      });
    },
    { scope: ref },
  );
  return ref;
}
