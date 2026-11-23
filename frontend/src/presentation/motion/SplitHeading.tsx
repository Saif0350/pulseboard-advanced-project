/*
  <SplitHeading> — word-by-word masked text reveal.
  Each word slides up from behind an overflow mask. `trigger="scroll"` plays
  when the heading scrolls into view; `trigger="mount"` plays immediately
  (and replays whenever `text` changes — e.g. a live status headline).
  Screen readers get the plain sentence via aria-label.
*/
"use client";

import { useRef, type ElementType } from "react";
import { cn } from "@/lib/utils";
import { gsap, MOTION_OK, useGSAP } from "./gsap";

interface SplitHeadingProps {
  text: string;
  as?: ElementType;
  className?: string;
  /** Words (0-based) rendered with the brand gradient. */
  highlight?: number[];
  trigger?: "scroll" | "mount";
  delay?: number;
  id?: string;
}

export function SplitHeading({
  text,
  as: Tag = "h2",
  className,
  highlight = [],
  trigger = "scroll",
  delay = 0,
  id,
}: SplitHeadingProps) {
  const ref = useRef<HTMLElement>(null);
  const words = text.split(/\s+/).filter(Boolean);

  useGSAP(
    () => {
      const root = ref.current;
      if (!root) return;
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        gsap.from(root.querySelectorAll("[data-word]"), {
          yPercent: 115,
          rotate: 4,
          duration: 1,
          ease: "expo.out",
          stagger: 0.06,
          delay,
          scrollTrigger: trigger === "scroll" ? { trigger: root, start: "top 90%", once: true } : undefined,
        });
      });
    },
    { scope: ref, dependencies: [text], revertOnUpdate: true },
  );

  return (
    <Tag ref={ref} id={id} aria-label={text} className={cn("text-balance", className)}>
      {words.map((word, i) => (
        <span key={`${word}-${i}`} aria-hidden="true" className="inline-block overflow-hidden pb-[0.12em] align-bottom -mb-[0.12em]">
          <span data-word className={cn("inline-block will-change-transform", highlight.includes(i) && "text-gradient")}>
            {word}
          </span>
          {i < words.length - 1 && " "}
        </span>
      ))}
    </Tag>
  );
}
