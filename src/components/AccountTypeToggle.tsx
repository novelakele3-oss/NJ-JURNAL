import { Building2, LineChart } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AccountKind } from "@/lib/firms";

/**
 * Segmented switch for "prop firm" vs "personal broker" — used on Onboarding and the Add
 * Account dialog so both places pick the account kind the same way (icon segments, not a
 * plain text radio group), and so the choice reliably drives which firm list + CSV template
 * apply downstream.
 */
export function AccountTypeToggle({
  value,
  onChange,
}: {
  value: AccountKind;
  onChange: (v: AccountKind) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Account type"
      className="relative grid grid-cols-2 rounded-xl border border-border bg-surface-2/40 p-1"
    >
      <span
        aria-hidden
        className={cn(
          "absolute inset-y-1 w-[calc(50%-0.25rem)] rounded-lg bg-primary/15 ring-1 ring-primary/30 transition-transform duration-200 ease-out",
          value === "broker" && "translate-x-[calc(100%+0.5rem)]",
        )}
      />
      {(
        [
          { kind: "prop" as const, label: "Prop firm", icon: Building2 },
          { kind: "broker" as const, label: "Personal broker", icon: LineChart },
        ]
      ).map(({ kind, label, icon: Icon }) => (
        <button
          key={kind}
          type="button"
          role="radio"
          aria-checked={value === kind}
          onClick={() => onChange(kind)}
          className={cn(
            "relative z-10 flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
            value === kind ? "text-primary" : "text-muted-foreground hover:text-foreground",
          )}
        >
          <Icon className="h-4 w-4" strokeWidth={2.2} />
          {label}
        </button>
      ))}
    </div>
  );
}
