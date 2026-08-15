import { useMemo, useState } from "react";
import { Check, ChevronDown, Landmark, Plus } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { firmsForKind, iconFor, type AccountKind, type FirmOption } from "@/lib/firms";

function OptionMark({ option, className }: { option: FirmOption; className?: string }) {
  return (
    <span
      className={cn(
        "flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-[10px] font-semibold text-white",
        option.color,
        className,
      )}
    >
      {option.mark}
    </span>
  );
}

export function BrokerPicker({
  kind,
  value,
  onChange,
}: {
  /** Restricts the list to firms of this type, so a "prop" account can only pick a prop firm
   *  (and a "broker" account only a broker) — CSV template locking depends on this being accurate. */
  kind: AccountKind;
  value: string;
  onChange: (name: string) => void;
}) {
  const [customOpen, setCustomOpen] = useState(false);
  const [customValue, setCustomValue] = useState("");

  const options = useMemo(() => firmsForKind(kind), [kind]);
  const selected = useMemo(() => iconFor(value || "Custom"), [value]);
  const label = kind === "prop" ? "Prop firms" : "Brokers";

  const commitCustom = () => {
    const v = customValue.trim();
    if (v) onChange(v);
    setCustomOpen(false);
    setCustomValue("");
  };

  return (
    <DropdownMenu
      onOpenChange={(open) => {
        if (!open) setCustomOpen(false);
      }}
    >
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex h-9 w-full items-center gap-2 rounded-md border border-input bg-background px-3 text-sm shadow-sm hover:bg-accent hover:text-accent-foreground"
        >
          {value ? <OptionMark option={selected} /> : <Landmark className="h-4 w-4 text-muted-foreground" />}
          <span className="flex-1 text-left truncate">
            {value || (kind === "prop" ? "Select prop firm" : "Select broker")}
          </span>
          <ChevronDown className="h-4 w-4 shrink-0 opacity-50" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64">
        <div className="px-2 pb-1 pt-1 text-xs font-medium text-muted-foreground">{label}</div>
        {options.map((opt) => (
          <DropdownMenuItem
            key={opt.name}
            className="gap-2"
            onSelect={() => onChange(opt.name)}
          >
            <OptionMark option={opt} />
            <span className="flex-1">{opt.name}</span>
            {value === opt.name && <Check className="h-4 w-4" />}
          </DropdownMenuItem>
        ))}

        <DropdownMenuSeparator />

        {customOpen ? (
          <div className="flex items-center gap-1.5 px-2 py-1.5" onClick={(e) => e.stopPropagation()}>
            <Input
              autoFocus
              value={customValue}
              onChange={(e) => setCustomValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") commitCustom();
                if (e.key === "Escape") setCustomOpen(false);
              }}
              placeholder={kind === "prop" ? "Firm name" : "Broker name"}
              className="h-8 text-sm"
            />
            <button
              type="button"
              onClick={commitCustom}
              className="flex h-8 items-center rounded-md bg-primary px-2 text-xs font-medium text-primary-foreground hover:bg-primary/90"
            >
              Add
            </button>
          </div>
        ) : (
          <DropdownMenuItem
            className="gap-2"
            onSelect={(e) => {
              e.preventDefault();
              setCustomOpen(true);
            }}
          >
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-dashed border-muted-foreground/50">
              <Plus className="h-3.5 w-3.5" />
            </span>
            <span>Other / custom</span>
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
