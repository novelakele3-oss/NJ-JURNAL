import { useEffect, useState, type FormEvent } from "react";
import { AlertTriangle, Trash2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import type { Account } from "@/lib/accounts";

/**
 * Destructive confirmation dialog for removing an account — modeled on GitHub's
 * "type the name to confirm" delete flow. Nothing is removed until the typed
 * value matches the account name exactly.
 */
export function DeleteAccountDialog({
  account,
  open,
  onOpenChange,
  onConfirm,
}: {
  account: Account | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (id: string) => void;
}) {
  const [confirmText, setConfirmText] = useState("");

  // Reset the typed confirmation whenever the dialog closes or targets a new account.
  useEffect(() => {
    if (!open) {
      const t = window.setTimeout(() => setConfirmText(""), 200);
      return () => window.clearTimeout(t);
    }
  }, [open]);

  if (!account) return null;

  const expected = account.name;
  const matches = confirmText.trim() === expected;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!matches) return;
    onConfirm(account.id);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="overflow-hidden border-border/60 p-0 sm:max-w-[420px]">
        <div className="p-6 sm:p-7">
          <DialogHeader className="space-y-2">
            <div className="mb-1 grid h-10 w-10 place-items-center rounded-xl bg-loss/10 ring-1 ring-loss/30">
              <AlertTriangle className="h-4.5 w-4.5 text-loss" strokeWidth={2.2} />
            </div>
            <DialogTitle className="font-display text-xl font-bold tracking-tight">
              Remove {expected}?
            </DialogTitle>
          </DialogHeader>

          <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
            This can't be undone. This will permanently remove{" "}
            <span className="font-medium text-foreground">{expected}</span> and its{" "}
            {account.trades.length} logged trade{account.trades.length === 1 ? "" : "s"} from the
            accounts dashboard.
          </p>

          <form className="mt-5 space-y-4" onSubmit={handleSubmit} noValidate>
            <div className="space-y-1.5">
              <Label
                htmlFor="delete-confirm-input"
                className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground/85"
              >
                Type <span className="font-mono text-foreground">{expected}</span> to confirm
              </Label>
              <Input
                id="delete-confirm-input"
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder={expected}
                autoComplete="off"
                autoFocus
                className={cn("h-11", confirmText && !matches && "border-loss/60 focus-visible:ring-loss/40")}
              />
            </div>

            <Button
              type="submit"
              variant="destructive"
              disabled={!matches}
              className="h-11 w-full text-[15px] font-semibold"
            >
              <Trash2 className="h-4 w-4" /> Remove account
            </Button>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}
