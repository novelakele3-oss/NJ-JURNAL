import { Wrench } from "lucide-react";
import { useStore, keyFor, type AdvancedPreferences } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { SettingsCard, ToggleRow } from "../shared";

export function AdvancedSection() {
  const { state, update } = useStore();
  const { user } = useAuth();
  const advanced = state.preferences.advanced;
  const setAdvanced = (patch: Partial<AdvancedPreferences>) =>
    update({ preferences: { ...state.preferences, advanced: { ...advanced, ...patch } } });

  const storageKey = keyFor(user?.email ?? null);

  return (
    <div className="space-y-4">
      <SettingsCard title="Experimental" hint="Early features — may change or break" icon={Wrench}>
        <ToggleRow
          title="Developer mode"
          description="Show raw IDs and extra diagnostics throughout the app"
          checked={advanced.developerMode}
          onCheckedChange={(v) => setAdvanced({ developerMode: v })}
        />
        <ToggleRow
          title="Experimental charts"
          description="Try newer chart renderers on Analytics before they're the default"
          checked={advanced.experimentalCharts}
          onCheckedChange={(v) => setAdvanced({ experimentalCharts: v })}
        />
        <ToggleRow
          title="Compact tables"
          description="Tighter row height in the trade log and journal tables"
          checked={advanced.compactTables}
          onCheckedChange={(v) => setAdvanced({ compactTables: v })}
        />
      </SettingsCard>

      <SettingsCard title="Storage" hint="Where this workspace lives" icon={Wrench}>
        <p className="text-xs leading-relaxed text-muted-foreground">
          Your trades, journal, and settings are saved to this browser's local storage under the key{" "}
          <code className="rounded bg-surface-2/60 px-1.5 py-0.5 font-mono text-[11px]">{storageKey}</code>.
          Clearing your browser data for this site will erase it — use{" "}
          <span className="font-medium text-foreground">Export &amp; reports</span> under Data &amp; Backup first.
        </p>
      </SettingsCard>
    </div>
  );
}
