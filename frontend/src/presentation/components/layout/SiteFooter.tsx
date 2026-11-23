import { BrandMark } from "./BrandMark";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-border/60">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-4 px-4 py-8 text-xs text-muted-foreground md:flex-row md:items-center md:justify-between md:px-8">
        <div className="flex items-center gap-3">
          <BrandMark className="h-7 w-7 rounded-lg" />
          <span>
            <span className="font-medium text-foreground">PulseBoard</span> · Real-time operations intelligence
          </span>
        </div>
        <div className="flex items-center gap-5">
          <a href={`${API_URL}/api/health`} target="_blank" rel="noopener noreferrer" className="transition-colors hover:text-foreground">
            API health
          </a>
          <a href="#overview" className="transition-colors hover:text-foreground">
            Back to top ↑
          </a>
        </div>
      </div>
    </footer>
  );
}
