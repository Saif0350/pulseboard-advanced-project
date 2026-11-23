/*
  <SiteHeader> — sticky glass header.
  - Condenses and gains a border once the page scrolls (ScrollTrigger toggle)
  - Highlights the nav link for whichever section is in view
  - Animated underline indicator slides between active links (GSAP)
*/
"use client";

import { useEffect, useRef, useState } from "react";
import { Clock3 } from "lucide-react";
import { cn, parseServerDate } from "@/lib/utils";
import { useDashboardStore } from "@/application/use-cases/dashboard-store";
import { ConnectionStatus } from "@/presentation/components/ui/ConnectionStatus";
import { gsap, ScrollTrigger, useGSAP } from "@/presentation/motion/gsap";
import { BrandMark } from "./BrandMark";

export const NAV_SECTIONS = [
  { id: "overview", label: "Overview" },
  { id: "metrics", label: "Live metrics" },
  { id: "focus", label: "Deep dive" },
  { id: "incidents", label: "Incidents" },
] as const;

function LastUpdated() {
  const lastUpdated = useDashboardStore((s) => s.lastUpdated);
  const [label, setLabel] = useState("—");
  useEffect(() => {
    // Formatted client-side only, avoiding SSR/locale hydration mismatch
    setLabel(lastUpdated ? parseServerDate(lastUpdated).toLocaleTimeString() : "Waiting for data");
  }, [lastUpdated]);
  return (
    <span className="hidden items-center gap-1.5 font-mono text-[11px] tabular-nums text-muted-foreground sm:inline-flex">
      <Clock3 size={13} aria-hidden="true" />
      <span className="sr-only">Last updated </span>
      {label}
    </span>
  );
}

export function SiteHeader() {
  const ref = useRef<HTMLElement>(null);
  const indicator = useRef<HTMLSpanElement>(null);
  const [active, setActive] = useState<string>(NAV_SECTIONS[0].id);
  const connectionStatus = useDashboardStore((s) => s.connectionStatus);

  useGSAP(
    () => {
      // Condensed state = "scrolled more than 24px". Driven by scroll position
      // rather than enter/leave, so it stays on all the way to the bottom.
      ScrollTrigger.create({
        start: 0,
        end: "max",
        onUpdate: (self) => {
          if (ref.current) ref.current.dataset.scrolled = String(self.scroll() > 24);
        },
      });
    },
    { scope: ref },
  );

  // Track the section in view. Section wrappers always render (only their
  // contents wait for data), so one observer pass at mount covers them.
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (visible) setActive(visible.target.id);
      },
      { rootMargin: "-35% 0px -55% 0px" },
    );
    NAV_SECTIONS.forEach(({ id }) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, []);

  // Slide the indicator under the active link
  useGSAP(
    () => {
      const link = ref.current?.querySelector<HTMLElement>(`[data-nav="${active}"]`);
      if (!link || !indicator.current) return;
      gsap.to(indicator.current, {
        x: link.offsetLeft,
        width: link.offsetWidth,
        autoAlpha: 1,
        duration: 0.5,
        ease: "expo.out",
      });
    },
    { dependencies: [active], scope: ref },
  );

  return (
    <header
      ref={ref}
      data-scrolled="false"
      className={cn(
        "group/header sticky top-0 z-40 border-b border-transparent transition-[background-color,border-color,backdrop-filter] duration-500",
        "data-[scrolled=true]:border-border/60 data-[scrolled=true]:bg-background/70 data-[scrolled=true]:backdrop-blur-xl",
      )}
    >
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 py-4 transition-[padding] duration-500 group-data-[scrolled=true]/header:py-2.5 md:px-8">
        <a href="#overview" className="flex items-center gap-3 rounded-xl" aria-label="PulseBoard — back to top">
          <BrandMark />
          <span className="flex flex-col leading-tight">
            <span className="text-[15px] font-semibold tracking-tight">PulseBoard</span>
            <span className="hidden text-[11px] text-muted-foreground sm:block">Operations intelligence</span>
          </span>
        </a>

        <nav aria-label="Dashboard sections" className="relative hidden items-center rounded-full border border-border/60 bg-card/50 p-1 backdrop-blur md:flex">
          <span
            ref={indicator}
            aria-hidden="true"
            className="invisible absolute left-0 top-1 h-[calc(100%-8px)] rounded-full bg-secondary/90 shadow-[inset_0_1px_0_hsl(0_0%_100%/0.06)]"
          />
          {NAV_SECTIONS.map(({ id, label }) => (
            <a
              key={id}
              href={`#${id}`}
              data-nav={id}
              aria-current={active === id ? "location" : undefined}
              className={cn(
                "relative z-10 rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors",
                active === id ? "text-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-4">
          <LastUpdated />
          <div className="rounded-full border border-border/60 bg-card/50 px-3 py-1.5 backdrop-blur">
            <ConnectionStatus status={connectionStatus} />
          </div>
        </div>
      </div>
    </header>
  );
}
