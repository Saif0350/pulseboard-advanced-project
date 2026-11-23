import { cn } from "@/lib/utils";

/** PulseBoard logomark — a heartbeat trace inside a gradient tile. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-brand/30 bg-gradient-to-br from-brand/25 to-brand-2/10 text-brand shadow-[0_0_24px_-6px_hsl(var(--brand)/0.6)]",
        className,
      )}
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
        <path
          d="M2 12h4l2.2-5.5L12 18l2.6-9 1.8 3H22"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}
