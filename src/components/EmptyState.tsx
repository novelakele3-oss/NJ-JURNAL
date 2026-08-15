import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * The one empty-state shape used everywhere in the app — a table with
 * no rows, a chart with no tagged data, a day with no trades. Same
 * icon treatment, same voice, same restrained motion, so an empty
 * screen reads as "nothing here yet" rather than "something broke".
 */
export function EmptyState({
  icon: Icon,
  title,
  description,
  actions,
  compact = false,
  className,
}: {
  icon?: LucideIcon;
  title: string;
  description?: string;
  actions?: ReactNode;
  compact?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-3 rounded-xl border border-dashed border-border/60 bg-surface-2/30 text-center",
        compact ? "px-6 py-10" : "px-6 py-16",
        className,
      )}
    >
      {Icon && (
        <span className="empty-icon-float grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent/60 text-muted-foreground ring-1 ring-border/70">
          <Icon className="h-5 w-5" strokeWidth={2} />
        </span>
      )}
      <div className="space-y-1">
        <p className={cn("font-display font-semibold", compact ? "text-sm" : "text-base")}>{title}</p>
        {description && (
          <p className="mx-auto max-w-sm text-xs text-muted-foreground sm:text-sm">{description}</p>
        )}
      </div>
      {actions && <div className="mt-1 flex flex-wrap items-center justify-center gap-2">{actions}</div>}
    </div>
  );
}
