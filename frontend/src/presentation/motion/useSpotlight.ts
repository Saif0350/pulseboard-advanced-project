/*
  useSpotlight — pointer-following glow for `.spotlight` surfaces.
  Writes --mx/--my CSS variables in a rAF, so hover effects never trigger
  React renders. Pair with the `.spotlight` class from globals.css.
*/
"use client";

import { useCallback, useRef, type PointerEvent } from "react";

export function useSpotlight<T extends HTMLElement>() {
  const frame = useRef<number | null>(null);

  const onPointerMove = useCallback((event: PointerEvent<T>) => {
    if (event.pointerType !== "mouse") return;
    const el = event.currentTarget;
    const { clientX, clientY } = event;
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const rect = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${clientX - rect.left}px`);
      el.style.setProperty("--my", `${clientY - rect.top}px`);
      frame.current = null;
    });
  }, []);

  return { onPointerMove };
}
