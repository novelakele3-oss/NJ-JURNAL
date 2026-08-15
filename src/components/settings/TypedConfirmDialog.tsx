import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { AlertTriangle } from "lucide-react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/**
 * Type-to-confirm dialog for the single most destructive action on a page — modeled on
 * DeleteAccountDialog's "type the word to confirm" pattern. Nothing happens until the
 * typed value matches `expected` exactly.
 */
export function TypedConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  expected,
  confirmLabel,
  icon: Icon = AlertTriangle,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: ReactNode;
  /** The exact text the user must type to enable the confirm button. */
  expected: string;
  confirmLabel: string;
  icon?: typeof AlertTriangle;
  onConfirm: () => void;
}) {
  const [text, setText] = useState("");

  useEffect(() => {
    if (!open) {
      const t = window.setTimeout(() => setText(""), 200);
      return () => window.clearTimeout(t);
    }
  }, [open]);

  const matches = text.trim() === expected;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!matches) return;
    onConfirm();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="overflow-hidden border-border/60 p-0 sm:max-w-[440px]">
        <div className="p-6 sm:p-7">
          <DialogHeader className="space-y-2">
            <div className="mb-1 grid h-10 w-10 place-items-center rounded-xl bg-loss/10 ring-1 ring-loss/30">
              <Icon className="h-4.5 w-4.5 text-loss" strokeWidth={2.2} />
            </div>
            <DialogTitle className="font-display text-xl font-bold tracking-tight">{title}</DialogTitle>
          </DialogHeader>

          <div className="mt-2 text-[13px] leading-relaxed text-muted-foreground">{description}</div>

          <form className="mt-5 space-y-4" onSubmit={handleSubmit} noValidate>
            <div className="space-y-1.5">
              <Label
                htmlFor="typed-confirm-input"
                className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground/85"
              >
                Type <span className="font-mono text-foreground">{expected}</span> to confirm
              </Label>
              <Input
                id="typed-confirm-input"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={expected}
                autoComplete="off"
                autoFocus
                className={cn("h-11", text && !matches && "border-loss/60 focus-visible:ring-loss/40")}
              />
            </div>

            <Button type="submit" variant="destructive" disabled={!matches} className="h-11 w-full text-[15px] font-semibold">
              {confirmLabel}
            </Button>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}
