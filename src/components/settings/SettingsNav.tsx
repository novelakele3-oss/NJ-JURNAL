import { useRef, useState, type KeyboardEvent } from "react";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { SETTINGS_SECTIONS, type SettingsSectionId } from "./config";

function NavRow({
  section,
  active,
  onSelect,
  onKeyDown,
  buttonRef,
}: {
  section: (typeof SETTINGS_SECTIONS)[number];
  active: boolean;
  onSelect: (id: SettingsSectionId) => void;
  onKeyDown?: (e: KeyboardEvent<HTMLButtonElement>, index: number) => void;
  buttonRef?: (el: HTMLButtonElement | null) => void;
}) {
  const Icon = section.icon;
  const index = SETTINGS_SECTIONS.findIndex((s) => s.id === section.id);
  return (
    <button
      type="button"
      ref={buttonRef}
      onClick={() => onSelect(section.id)}
      onKeyDown={(e) => onKeyDown?.(e, index)}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]",
        active
          ? "bg-primary/12 text-foreground"
          : "text-muted-foreground hover:translate-x-0.5 hover:bg-accent/60 hover:text-foreground",
      )}
    >
      <span
        className={cn(
          "animate-auth-icon-pop absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-primary transition-opacity",
          active ? "opacity-100" : "opacity-0",
        )}
      />
      <span
        className={cn(
          "grid h-8 w-8 shrink-0 place-items-center rounded-lg transition-colors",
          active ? "bg-primary/15 text-primary" : "bg-accent/50 text-muted-foreground group-hover:text-foreground",
        )}
      >
        <Icon className="h-4 w-4" strokeWidth={2.2} />
      </span>
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block truncate">{section.label}</span>
        <span className="block truncate text-[11px] font-normal text-muted-foreground/80">{section.hint}</span>
      </span>
    </button>
  );
}

/** Desktop left settings rail — always visible, one category active at a time. */
export function SettingsNavDesktop({
  active,
  onSelect,
}: {
  active: SettingsSectionId;
  onSelect: (id: SettingsSectionId) => void;
}) {
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const delta = e.key === "ArrowDown" ? 1 : -1;
    const next = (index + delta + SETTINGS_SECTIONS.length) % SETTINGS_SECTIONS.length;
    buttonRefs.current[next]?.focus();
  };

  return (
    <nav aria-label="Settings sections" className="hidden w-64 shrink-0 lg:block">
      <div className="sticky top-[92px] flex flex-col gap-1">
        {SETTINGS_SECTIONS.map((section, i) => (
          <NavRow
            key={section.id}
            section={section}
            active={section.id === active}
            onSelect={onSelect}
            onKeyDown={handleKeyDown}
            buttonRef={(el) => { buttonRefs.current[i] = el; }}
          />
        ))}
      </div>
    </nav>
  );
}

/**
 * Mobile settings navigation — a single compact bar showing the current section, which
 * opens a bottom sheet with every category listed in one touch-friendly column. Avoids
 * horizontal scrolling entirely, and the sheet itself is capped to a comfortable height
 * so it always fits within a phone viewport.
 */
export function SettingsNavMobile({
  active,
  onSelect,
}: {
  active: SettingsSectionId;
  onSelect: (id: SettingsSectionId) => void;
}) {
  const [open, setOpen] = useState(false);
  const current = SETTINGS_SECTIONS.find((s) => s.id === active) ?? SETTINGS_SECTIONS[0];
  const Icon = current.icon;

  return (
    <div className="lg:hidden">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex w-full items-center gap-3 rounded-xl border border-border/70 bg-surface-2/40 px-3.5 py-3 text-left transition-colors hover:border-primary/30 active:scale-[0.99]"
      >
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary/15 text-primary">
          <Icon className="h-4 w-4" strokeWidth={2.2} />
        </span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Section</span>
          <span className="block truncate text-sm font-semibold">{current.label}</span>
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={2.2} />
      </button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="bottom"
          className="flex max-h-[85dvh] flex-col gap-0 overflow-hidden rounded-t-2xl border-border/70 p-0"
        >
          <SheetHeader className="shrink-0 border-b border-border/70 px-5 py-4 text-left">
            <SheetTitle className="font-display text-base font-bold">Settings</SheetTitle>
          </SheetHeader>
          <div className="flex-1 space-y-1 overflow-y-auto px-3 py-3">
            {SETTINGS_SECTIONS.map((section) => {
              const isActive = section.id === active;
              const SectionIcon = section.icon;
              return (
                <button
                  key={section.id}
                  type="button"
                  onClick={() => {
                    onSelect(section.id);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-xl px-3 py-3.5 text-left transition-colors",
                    isActive ? "bg-primary/12" : "hover:bg-accent/60 active:bg-accent/80",
                  )}
                >
                  <span
                    className={cn(
                      "grid h-9 w-9 shrink-0 place-items-center rounded-lg",
                      isActive ? "bg-primary/15 text-primary" : "bg-accent/50 text-muted-foreground",
                    )}
                  >
                    <SectionIcon className="h-4 w-4" strokeWidth={2.2} />
                  </span>
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className={cn("block truncate text-sm font-medium", isActive && "text-foreground")}>
                      {section.label}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">{section.hint}</span>
                  </span>
                  {isActive && <Check className="h-4 w-4 shrink-0 text-primary" strokeWidth={2.5} />}
                </button>
              );
            })}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
