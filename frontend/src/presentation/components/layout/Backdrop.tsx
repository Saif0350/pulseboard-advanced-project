/*
  <Backdrop> — fixed ambient layer behind the app.
  Soft radial "aurora" orbs drift at different speeds as the page scrolls
  (scrubbed ScrollTrigger parallax).
*/
"use client";

import { useRef } from "react";
import { gsap, MOTION_OK, useGSAP } from "@/presentation/motion/gsap";
import { AmbientLayers } from "./AmbientLayers";

export function Backdrop() {
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        gsap.utils.toArray<HTMLElement>("[data-speed]", ref.current).forEach((orb) => {
          gsap.to(orb, {
            yPercent: Number(orb.dataset.speed),
            ease: "none",
            scrollTrigger: { start: 0, end: "max", scrub: 0.6 },
          });
        });
        // Grid fades out as content takes over
        gsap.to("[data-grid]", {
          opacity: 0.25,
          ease: "none",
          scrollTrigger: { start: 0, end: () => window.innerHeight, scrub: true },
        });
      });
    },
    { scope: ref },
  );

  return (
    <div ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <AmbientLayers />
    </div>
  );
}
