import { Fingerprint } from "lucide-react";
import { useStore, type SecurityPreferences } from "@/lib/store";
import { SelectField, SettingsCard, ToggleRow } from "../shared";

const AUTO_LOCK_OPTIONS = [
  { value: "0", label: "Never" },
  { value: "5", label: "5 minutes" },
  { value: "15", label: "15 minutes" },
  { value: "30", label: "30 minutes" },
];

export function SecuritySection() {
  const { state, update } = useStore();
  const security = state.preferences.security;
  const setSecurity = (patch: Partial<SecurityPreferences>) =>
    update({ preferences: { ...state.preferences, security: { ...security, ...patch } } });

  return (
    <div className="space-y-4">
      <div className="panel border-primary/20 bg-primary/[0.04] p-4 text-xs text-muted-foreground">
        This is a local, browser-based workspace — there's no server account to compromise. These controls
        govern what's visible on screen and how much friction destructive actions have.
      </div>
      <SettingsCard title="Privacy" icon={Fingerprint}>
        <ToggleRow
          title="Mask account balances"
          description="Hide equity and account size figures behind •••• until revealed"
          checked={security.maskAccountBalances}
          onCheckedChange={(v) => setSecurity({ maskAccountBalances: v })}
        />
        <ToggleRow
          title="Require confirmation on delete"
          description="Ask you to type the account name before removing it, and confirm before clearing trades"
          checked={security.requireConfirmOnDelete}
          onCheckedChange={(v) => setSecurity({ requireConfirmOnDelete: v })}
        />
        <SelectField
          label="Auto-lock after inactivity"
          hint="Requires signing back in after this much idle time"
          value={String(security.autoLockMinutes)}
          onValueChange={(v) => setSecurity({ autoLockMinutes: Number(v) })}
          options={AUTO_LOCK_OPTIONS}
        />
      </SettingsCard>
    </div>
  );
}
