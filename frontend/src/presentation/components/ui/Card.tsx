/*
  PRESENTATION — src/presentation/components/ui/Card.tsx
  Generic premium surface used throughout the dashboard.
*/
import { cn } from "@/lib/utils";

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

export function Card({ className, children, ...props }: CardProps) {
  return (
    <div className={cn("surface rounded-2xl p-5", className)} {...props}>
      {children}
    </div>
  );
}

export function CardHeader({ className, children, ...props }: CardProps) {
  return (
    <div className={cn("mb-3 flex items-center justify-between", className)} {...props}>
      {children}
    </div>
  );
}

export function CardTitle({ className, children, ...props }: CardProps) {
  return (
    <h3 className={cn("text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground", className)} {...props}>
      {children}
    </h3>
  );
}
