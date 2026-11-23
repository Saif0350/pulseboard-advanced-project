/*
  PRESENTATION — MOTION — src/presentation/motion/gsap.ts
  Single place where GSAP plugins are registered. Import gsap / ScrollTrigger /
  useGSAP from here (never from "gsap" directly) so registration always runs.
*/
"use client";

import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger, useGSAP);
  gsap.defaults({ ease: "power3.out", duration: 0.8 });
}

/** Animate only for users who haven't asked the OS to reduce motion. */
export const MOTION_OK = "(prefers-reduced-motion: no-preference)";
export const MOTION_REDUCED = "(prefers-reduced-motion: reduce)";

export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia(MOTION_REDUCED).matches;
}

export { gsap, ScrollTrigger, useGSAP };
