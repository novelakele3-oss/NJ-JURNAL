import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "neutral",
  className,
}: {
  label: string;
  value: string;
  hint?: string;
  icon?: LucideIcon;
  tone?: "neutral" | "profit" | "loss" | "gold";
  className?: string;
}) {
  const toneText =
    tone === "profit" ? "text-profit" : tone === "loss" ? "text-loss" : tone === "gold" ? "text-primary" : "text-foreground";
  return (
    <div className={cn("panel lift group relative overflow-hidden p-4 sm:p-5", className)}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
          {label}
        </p>
        {Icon && (
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-accent/60 text-muted-foreground transition-all duration-200 group-hover:scale-105 group-hover:bg-primary/15 group-hover:text-primary">
            <Icon className="h-4 w-4" strokeWidth={2.2} />
          </span>
        )}
      </div>
      <p className={cn("num mt-3 text-2xl font-semibold sm:text-[28px]", toneText)}>{value}</p>
      {hint && <p className="mt-1.5 text-xs text-muted-foreground">{hint}</p>}
      <span className="pointer-events-none absolute -bottom-16 -right-10 h-32 w-32 rounded-full bg-primary/5 blur-2xl transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-125" />
    </div>
  );
}
