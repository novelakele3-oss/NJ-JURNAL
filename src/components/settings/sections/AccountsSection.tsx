import { useState } from "react";
import { toast } from "sonner";
import { Check, Landmark, Plus, Trash2, Wallet } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BrokerPicker } from "@/components/BrokerPicker";
import { AddAccountDialog } from "@/components/AddAccountDialog";
import { DeleteAccountDialog } from "@/components/DeleteAccountDialog";
import { money } from "@/lib/analytics";
import { useActiveAccount, type Account, type AccountStatus } from "@/lib/accounts";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { Field, SelectField, SettingsCard } from "../shared";
import { avatarColor, initialsFor } from "../avatar";

const CURRENCIES = ["USD", "EUR", "GBP", "AUD", "CAD"];

const STATUS_STYLE: Record<AccountStatus, string> = {
  active: "border-profit/40 bg-profit/10 text-profit",
  paused: "border-border bg-accent/50 text-muted-foreground",
  passed: "border-primary/40 bg-primary/10 text-primary",
  breached: "border-loss/40 bg-loss/10 text-loss",
};

export function AccountsSection() {
  const { state, updateAccount, removeAccount } = useStore();
  const { accounts, active, isPrimary, setActiveAccount } = useActiveAccount();
  const [addOpen, setAddOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Account | null>(null);

  const setActiveAcc = (patch: Partial<Pick<Account, "name" | "broker" | "accountSize" | "currency">>) =>
    updateAccount(active.id, patch);

  return (
    <div className="space-y-4">
      <SettingsCard
        title="Trading accounts"
        hint="Pick which connected account this app is scoped to"
        icon={Wallet}
        actions={
          <Button size="sm" variant="outline" onClick={() => setAddOpen(true)}>
            <Plus className="h-3.5 w-3.5" /> Add account
          </Button>
        }
      >
        <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
          {accounts.map((acc) => {
            const isActive = acc.id === active.id;
            return (
              <button
                key={acc.id}
                type="button"
                onClick={() => setActiveAccount(acc.id)}
                className={cn(
                  "group flex items-center gap-3 rounded-xl border p-3.5 text-left transition-all duration-200",
                  isActive
                    ? "border-primary/50 bg-primary/[0.06] shadow-[0_0_0_1px_var(--color-primary)_inset]"
                    : "border-border bg-surface-2/30 hover:border-primary/25 hover:bg-accent/30",
                )}
              >
                <span
                  className={cn(
                    "grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-gradient-to-br text-[11px] font-bold text-white shadow-sm",
                    avatarColor(acc.id),
                  )}
                >
                  {initialsFor(acc.broker || acc.name)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-semibold">{acc.name}</span>
                    {isActive && <Check className="h-3.5 w-3.5 shrink-0 text-primary" strokeWidth={2.5} />}
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                    {acc.broker} · {money(acc.equity, acc.currency)}
                  </span>
                </span>
                <Badge variant="outline" className={cn("shrink-0 text-[10px] capitalize", STATUS_STYLE[acc.status])}>
                  {acc.status}
                </Badge>
              </button>
            );
          })}
        </div>
      </SettingsCard>

      <SettingsCard
        title={isPrimary ? `${active.name} · primary account` : `${active.name} details`}
        hint={isPrimary ? undefined : "This is a manually-connected account"}
        icon={Landmark}
        actions={
          !isPrimary ? (
            <Button
              size="sm"
              variant="outline"
              className="border-loss/40 text-loss hover:border-loss/60 hover:bg-loss/10 hover:text-loss"
              onClick={() => {
                const acc = state.manualAccounts.find((a) => a.id === active.id);
                if (acc) setDeleteTarget(acc);
              }}
            >
              <Trash2 className="h-3.5 w-3.5" /> Remove
            </Button>
          ) : undefined
        }
      >
        {isPrimary ? (
          <p className="text-xs text-muted-foreground">
            Name, broker, account size, currency, and risk settings for your primary account live under{" "}
            <span className="font-medium text-foreground">Profile</span> and{" "}
            <span className="font-medium text-foreground">Trading Preferences</span>.
          </p>
        ) : (
          <>
            <Field label="Account name">
              <Input value={active.name} onChange={(e) => setActiveAcc({ name: e.target.value })} />
            </Field>
            <Field label="Prop firm / broker">
              <BrokerPicker kind={active.accountType} value={active.broker} onChange={(name) => setActiveAcc({ broker: name })} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Account size">
                <Input
                  type="number"
                  value={active.accountSize}
                  onChange={(e) => setActiveAcc({ accountSize: Number(e.target.value) || 0 })}
                />
              </Field>
              <SelectField
                label="Currency"
                value={active.currency}
                onValueChange={(v) => setActiveAcc({ currency: v })}
                options={CURRENCIES.map((c) => ({ value: c, label: c }))}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              Trade history for this account comes from the CSV you imported when you added it — re-add the
              account to refresh it.
            </p>
          </>
        )}
      </SettingsCard>

      <AddAccountDialog open={addOpen} onOpenChange={setAddOpen} />
      <DeleteAccountDialog
        account={deleteTarget}
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        onConfirm={(id) => {
          removeAccount(id);
          toast.success("Account removed");
        }}
      />
    </div>
  );
}
