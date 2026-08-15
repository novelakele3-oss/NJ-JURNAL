import { useEffect, useRef, useState, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { AlertTriangle } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";

/** A single labeled form control — the base unit of every settings section. */
export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** A titled card that groups related fields — the standard content block within a settings section. */
export function SettingsCard({
  title,
  hint,
  icon,
  actions,
  children,
  className,
}: {
  title: string;
  hint?: string;
  icon?: LucideIcon;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const Icon = icon;
  return (
    <div className={cn("panel space-y-4 p-5", className)}>
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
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
      {children}
    </div>
  );
}

export function ToggleRow({
  icon: Icon,
  title,
  description,
  checked,
  onCheckedChange,
  disabled,
}: {
  icon?: LucideIcon;
  title: string;
  description?: string;
  checked: boolean;
  onCheckedChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-surface-2/30 px-3.5 py-3">
      <div className="flex items-center gap-3">
        {Icon && (
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-accent/60 text-muted-foreground">
            <Icon className="h-4 w-4" strokeWidth={2.2} />
          </span>
        )}
        <div>
          <p className="text-sm font-medium">{title}</p>
          {description && <p className="text-xs text-muted-foreground">{description}</p>}
        </div>
      </div>
      <Switch checked={checked} onCheckedChange={onCheckedChange} disabled={disabled} />
    </div>
  );
}

export function SelectField<T extends string>({
  label,
  hint,
  value,
  onValueChange,
  options,
}: {
  label: string;
  hint?: string;
  value: T;
  onValueChange: (v: T) => void;
  options: { value: T; label: string }[];
}) {
  return (
    <Field label={label} hint={hint}>
      <Select value={value} onValueChange={(v) => onValueChange(v as T)}>
        <SelectTrigger><SelectValue /></SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}

export function ActionRow({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
  destructive,
  confirmTitle,
  confirmDescription,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  actionLabel: string;
  onAction: () => void;
  destructive?: boolean;
  confirmTitle?: string;
  confirmDescription?: string;
}) {
  const trigger = (
    <Button
      variant="outline"
      size="sm"
      className={cn(
        "w-full shrink-0 sm:w-auto",
        destructive && "border-loss/40 text-loss hover:border-loss/60 hover:bg-loss/10 hover:text-loss",
      )}
      onClick={confirmTitle ? undefined : onAction}
    >
      <Icon className="h-3.5 w-3.5" /> {actionLabel}
    </Button>
  );

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border/60 bg-surface-2/30 p-4 transition-colors hover:border-primary/25 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3.5">
        <span
          className={cn(
            "grid h-9 w-9 shrink-0 place-items-center rounded-lg",
            destructive ? "bg-loss/10 text-loss" : "bg-accent/60 text-muted-foreground",
          )}
        >
          <Icon className="h-4 w-4" strokeWidth={2.2} />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold">{title}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{description}</p>
        </div>
      </div>

      {confirmTitle ? (
        <AlertDialog>
          <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
          <AlertDialogContent className="overflow-hidden border-border/60 p-0 sm:max-w-[420px]">
            <div className="p-6 sm:p-7">
              <div className="mb-1 grid h-10 w-10 place-items-center rounded-xl bg-loss/10 ring-1 ring-loss/30">
                <AlertTriangle className="h-4.5 w-4.5 text-loss" strokeWidth={2.2} />
              </div>
              <AlertDialogHeader className="space-y-2 text-left">
                <AlertDialogTitle className="font-display text-xl font-bold tracking-tight">
                  {confirmTitle}
                </AlertDialogTitle>
                <AlertDialogDescription className="text-[13px] leading-relaxed">
                  {confirmDescription}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter className="mt-5 gap-2 sm:gap-2">
                <AlertDialogCancel className="mt-0">Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={onAction} className={buttonVariants({ variant: "destructive" })}>
                  {actionLabel}
                </AlertDialogAction>
              </AlertDialogFooter>
            </div>
          </AlertDialogContent>
        </AlertDialog>
      ) : (
        trigger
      )}
    </div>
  );
}

export type SaveStatus = "idle" | "saving" | "saved";

/**
 * Cosmetic save-status indicator for the settings header. Everything in this app persists
 * to localStorage the instant state changes (see StoreProvider), so there's nothing to
 * actually flush here — this just gives the UI a brief "Saving…" beat before settling on
 * "Saved", which is what a premium settings screen is expected to show.
 */
export function useSaveStatus(dep: unknown) {
  const [status, setStatus] = useState<SaveStatus>("idle");
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const isFirstRun = useRef(true);
  const serialized = JSON.stringify(dep);

  useEffect(() => {
    if (isFirstRun.current) {
      isFirstRun.current = false;
      return;
    }
    setStatus("saving");
    const t = window.setTimeout(() => {
      setStatus("saved");
      setLastSaved(new Date());
    }, 420);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serialized]);

  return { status, lastSaved };
}

/** Formats a timestamp as "just now" / "2m ago" / a locale time, ticking every 30s. */
export function useRelativeTime(date: Date | null) {
  const [, forceTick] = useState(0);
  useEffect(() => {
    if (!date) return;
    const id = window.setInterval(() => forceTick((n) => n + 1), 30_000);
    return () => window.clearInterval(id);
  }, [date]);

  if (!date) return null;
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin < 1) return "just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  return date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}
