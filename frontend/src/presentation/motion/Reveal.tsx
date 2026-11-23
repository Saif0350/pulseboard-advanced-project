/*
  <Reveal> — scroll-triggered staggered entrance.
  Children marked with `data-reveal` fade/slide in as they enter the viewport
  (batched, so items that enter together stagger together). Without any
  marked children, the wrapper itself is revealed.
*/
"use client";

import { useRef, type ElementType, type ReactNode } from "react";
import { gsap, MOTION_OK, ScrollTrigger, useGSAP } from "./gsap";

interface RevealProps {
  children: ReactNode;
  as?: ElementType;
  className?: string;
  id?: string;
  y?: number;
  stagger?: number;
  "aria-labelledby"?: string;
}

export function Reveal({ children, as: Tag = "div", className, y = 28, stagger = 0.07, ...rest }: RevealProps) {
  const ref = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const root = ref.current;
      if (!root) return;
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const marked = gsap.utils.toArray<HTMLElement>("[data-reveal]", root);
        const targets = marked.length ? marked : [root];
        gsap.set(targets, { autoAlpha: 0, y });
        ScrollTrigger.batch(targets, {
          start: "top 92%",
          once: true,
          onEnter: (batch) =>
            gsap.to(batch, {
              autoAlpha: 1,
              y: 0,
              duration: 0.9,
              stagger,
              overwrite: true,
              clearProps: "transform",
            }),
        });
      });
    },
    { scope: ref },
  );

  return (
    <Tag ref={ref} className={className} {...rest}>
      {children}
    </Tag>
  );
}
