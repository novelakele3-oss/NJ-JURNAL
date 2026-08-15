import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export function SectionHead({
  title,
  hint,
  actions,
  icon: Icon,
}: {
  title: string;
  hint?: string;
  actions?: ReactNode;
  /** Optional leading icon, rendered in a small graphite bubble ahead of the title. */
  icon?: LucideIcon;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2.5">
        {Icon && (
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-primary/12 text-primary ring-1 ring-primary/20">
            <Icon className="h-3.5 w-3.5" strokeWidth={2.3} />
          </span>
        )}
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <h3 className="font-display text-sm font-semibold">{title}</h3>
          {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
        </div>
      </div>
      {actions}
    </div>
  );
}
