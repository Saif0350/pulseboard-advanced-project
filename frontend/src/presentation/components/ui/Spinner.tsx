/*
  PRESENTATION — src/presentation/components/ui/Spinner.tsx
*/
import { cn } from "@/lib/utils";

export function Spinner({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "inline-block h-5 w-5 animate-spin rounded-full border-2 border-brand/30 border-t-brand",
        className
      )}
      role="status"
      aria-label="Loading"
    />
  );
}
