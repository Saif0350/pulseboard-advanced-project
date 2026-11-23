import type { ReactNode } from "react";
import { SplitHeading } from "@/presentation/motion/SplitHeading";

interface SectionHeadingProps {
  id: string;
  eyebrow: string;
  title: string;
  highlight?: number[];
  description?: string;
  aside?: ReactNode;
}

export function SectionHeading({ id, eyebrow, title, highlight, description, aside }: SectionHeadingProps) {
  return (
    <div className="mb-8 flex flex-col gap-4 md:mb-10 md:flex-row md:items-end md:justify-between">
      <div className="max-w-2xl">
        <p className="eyebrow">{eyebrow}</p>
        <SplitHeading
          id={id}
          text={title}
          highlight={highlight}
          className="mt-3 text-3xl font-semibold tracking-[-0.03em] md:text-4xl lg:text-5xl"
        />
        {description && <p className="mt-3 text-sm leading-relaxed text-muted-foreground md:text-base">{description}</p>}
      </div>
      {aside}
    </div>
  );
}
