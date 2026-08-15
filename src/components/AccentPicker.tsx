import { Check } from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ACCENTS, useAccent, type Accent } from "@/lib/accent";
import { cn } from "@/lib/utils";
import { AccentIcon } from "@/components/icons/AccentIcon";

function DotPair({ dots }: { dots: [string, string] }) {
  return (
    <span className="flex shrink-0 -space-x-1.5">
      <span className="h-3 w-3 rounded-full ring-2 ring-popover" style={{ backgroundColor: dots[0] }} />
      <span className="h-3 w-3 rounded-full ring-2 ring-popover" style={{ backgroundColor: dots[1] }} />
    </span>
  );
}

/** Small badge meant to sit on/over another icon. Kept for reuse elsewhere; the sidebar
 *  now uses AccentNavTrigger instead, as its own standalone row. */
export function AccentPickerBadge({ className }: { className?: string }) {
  const { accent } = useAccent();
  const current = ACCENTS.find((a) => a.value === accent) ?? ACCENTS[0];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          data-accent-trigger
          aria-label="Choose accent color"
          title="Accent color"
          className={cn(
            "grid h-4.5 w-4.5 place-items-center rounded-full border border-sidebar shadow-sm ring-1 ring-border/70 hover:scale-110 transition-transform",
            className,
          )}
          style={{ background: `linear-gradient(135deg, ${current.dots[0]}, ${current.dots[1]})` }}
        >
          <AccentIcon className="h-2.5 w-2.5 text-white drop-shadow-sm" strokeWidth={2.5} />
        </button>
      </DropdownMenuTrigger>
      <AccentMenuContent />
    </DropdownMenu>
  );
}

/** Standalone sidebar nav row for the color picker — its own dedicated icon, styled to
 *  match the other nav rows (Dashboard, Trades, etc.) rather than sitting on top of Settings.
 *  Picking a color closes the menu and jumps to the Dashboard so the change is visible right away. */
export function AccentNavTrigger({ collapsed = false }: { collapsed?: boolean }) {
  const { accent } = useAccent();
  const current = ACCENTS.find((a) => a.value === accent) ?? ACCENTS[0];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Choose accent color"
          title="Accent color"
          className={cn(
            "group relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground transition-all hover:bg-accent/60 hover:text-foreground",
            collapsed && "justify-center px-0",
          )}
        >
          <AccentIcon className="h-4 w-4 shrink-0" strokeWidth={2.2} />
          {!collapsed && <span className="flex-1 text-left">Color</span>}
          {!collapsed && <DotPair dots={current.dots} />}
        </button>
      </DropdownMenuTrigger>
      <AccentMenuContent navigateOnSelect />
    </DropdownMenu>
  );
}

/** Full trigger + menu, for use inline (e.g. inside a settings panel). */
export function AccentPicker() {
  const { accent } = useAccent();
  const current = ACCENTS.find((a) => a.value === accent) ?? ACCENTS[0];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex h-9 items-center gap-2 rounded-full border border-input bg-background px-3 text-sm shadow-sm hover:bg-accent hover:text-accent-foreground"
        >
          <DotPair dots={current.dots} />
          <span>{current.label}</span>
        </button>
      </DropdownMenuTrigger>
      <AccentMenuContent />
    </DropdownMenu>
  );
}

function AccentMenuContent({ navigateOnSelect = false }: { navigateOnSelect?: boolean }) {
  const { accent, setAccent } = useAccent();
  const navigate = useNavigate();

  const handleSelect = (value: Accent) => {
    setAccent(value);
    if (navigateOnSelect) navigate("/");
  };

  return (
    <DropdownMenuContent align="start" className="w-44">
      <div className="flex items-center gap-1.5 px-2 pb-1 pt-1 text-xs font-medium text-muted-foreground">
        <AccentIcon className="h-3.5 w-3.5" strokeWidth={1.8} />
        Accent color
      </div>
      {ACCENTS.map((opt) => (
        <DropdownMenuItem key={opt.value} className="gap-2" onSelect={() => handleSelect(opt.value)}>
          <DotPair dots={opt.dots} />
          <span className="flex-1">{opt.label}</span>
          {accent === opt.value && <Check className="h-4 w-4" />}
        </DropdownMenuItem>
      ))}
    </DropdownMenuContent>
  );
}
