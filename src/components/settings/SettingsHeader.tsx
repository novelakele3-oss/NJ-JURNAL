import { Check, Loader2, Wallet } from "lucide-react";
import { useRelativeTime, type SaveStatus } from "./shared";

function StatusPill({ status, lastSaved }: { status: SaveStatus; lastSaved: Date | null }) {
  const relative = useRelativeTime(lastSaved);

  if (status === "saving") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-surface-2/50 px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
        <Loader2 className="h-3 w-3 animate-spin" strokeWidth={2.5} />
        Saving…
      </span>
    );
  }

  if (status === "saved") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-profit/30 bg-profit/10 px-2.5 py-1 text-[11px] font-medium text-profit">
        <Check className="h-3 w-3" strokeWidth={2.5} />
        Saved{relative ? ` · ${relative}` : ""}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-surface-2/50 px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
      <Check className="h-3 w-3" strokeWidth={2.5} />
      All changes saved
    </span>
  );
}

/** Small pill naming the account currently in scope — slots into AppShell's header actions. */
function AccountChip({ label }: { label: string }) {
  return (
    <span className="hidden items-center gap-1.5 rounded-full border border-border/70 bg-surface-2/50 px-2.5 py-1 text-[11px] font-medium text-muted-foreground sm:inline-flex">
      <Wallet className="h-3 w-3" strokeWidth={2.5} />
      {label}
    </span>
  );
}

/** Renders into AppShell's `actions` slot: current-account indicator + saved/unsaved status. */
export function SettingsHeaderActions({
  accountLabel,
  status,
  lastSaved,
}: {
  accountLabel?: string;
  status: SaveStatus;
  lastSaved: Date | null;
}) {
  return (
    <>
      {accountLabel && <AccountChip label={accountLabel} />}
      <StatusPill status={status} lastSaved={lastSaved} />
    </>
  );
}
