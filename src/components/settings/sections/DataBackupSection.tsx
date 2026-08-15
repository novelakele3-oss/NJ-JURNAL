import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Boxes, ClipboardList, Database, Download, FileJson, FolderDown, ListTree,
  RotateCcw, Settings2, ShieldAlert, Trash2, Upload, Wallet,
} from "lucide-react";
import { ExportDialog } from "@/components/ExportDialog";
import { ImportDialog } from "@/components/ImportDialog";
import { ImportWorkspaceDialog } from "@/components/ImportWorkspaceDialog";
import { TypedConfirmDialog } from "../TypedConfirmDialog";
import { useAuth } from "@/lib/auth";
import { useAccounts } from "@/lib/accounts";
import { DEFAULT_PREFERENCES, keyFor, useStore, type BackupPreferences } from "@/lib/store";
import { exportSettingsJson, exportWorkspaceJson, getLastExport } from "@/lib/export";
import { ActionRow, SelectField, SettingsCard, ToggleRow, useRelativeTime } from "../shared";

const FREQUENCY_OPTIONS = [
  { value: "1", label: "Daily" },
  { value: "7", label: "Weekly" },
  { value: "30", label: "Monthly" },
];

function StatTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border/60 bg-surface-2/30 px-3.5 py-3">
      <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">{label}</p>
      <p className="mt-1 text-base font-semibold">{value}</p>
    </div>
  );
}

export function DataBackupSection() {
  const { state, update, reset, clearTrades, resetPreferences, deleteLocalData } = useStore();
  const { user, logout } = useAuth();
  const accounts = useAccounts();

  const [exportOpen, setExportOpen] = useState(false);
  const [importTradesOpen, setImportTradesOpen] = useState(false);
  const [importWorkspaceOpen, setImportWorkspaceOpen] = useState(false);
  const [deleteLocalOpen, setDeleteLocalOpen] = useState(false);

  const backup = state.preferences.backup;
  const setBackup = (patch: Partial<BackupPreferences>) =>
    update({ preferences: { ...state.preferences, backup: { ...backup, ...patch } } });

  const isDefaultSettings = useMemo(
    () => JSON.stringify(state.preferences) === JSON.stringify(DEFAULT_PREFERENCES),
    [state.preferences],
  );

  const lastExport = getLastExport();
  const lastExportRelative = useRelativeTime(lastExport ? new Date(lastExport.at) : null);

  return (
    <div className="space-y-4">
      <SettingsCard title="Data overview" hint="What's currently stored in this workspace" icon={Boxes} className="space-y-3">
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          <StatTile label="Trades" value={String(state.trades.length)} />
          <StatTile label="Accounts" value={String(accounts.length)} />
          <StatTile label="Watchlist" value={String(state.profile.pairs.length)} />
          <StatTile label="Journal entries" value={String(state.entries.length)} />
          <StatTile label="Settings" value={isDefaultSettings ? "Default" : "Customized"} />
          <StatTile label="Last export" value={lastExport ? (lastExportRelative ?? "just now") : "Never"} />
        </div>
      </SettingsCard>

      <SettingsCard title="Backups" hint="Gentle reminders to export your data" icon={Database}>
        <ToggleRow
          title="Backup reminders"
          description="Nudge you to export a CSV backup on a schedule"
          checked={backup.backupReminders}
          onCheckedChange={(v) => setBackup({ backupReminders: v })}
        />
        {backup.backupReminders && (
          <SelectField
            label="Reminder frequency"
            value={String(backup.reminderFrequencyDays)}
            onValueChange={(v) => setBackup({ reminderFrequencyDays: Number(v) })}
            options={FREQUENCY_OPTIONS}
          />
        )}
      </SettingsCard>

      <SettingsCard title="Export" hint="Everything is generated locally in this browser" icon={FolderDown} className="space-y-2.5">
        <ActionRow
          icon={ClipboardList}
          title="Export trades & reports"
          description="CSV trade data, trade-log and performance PDFs, and monthly reports for this account."
          actionLabel="Export"
          onAction={() => setExportOpen(true)}
        />
        <ActionRow
          icon={FileJson}
          title="Export full workspace"
          description="Everything: profile, trades, journal, playbook rules, connected accounts, and preferences as one JSON file — for backup or moving to another browser."
          actionLabel="Export"
          onAction={() => {
            exportWorkspaceJson(state);
            toast.success("Workspace exported", { description: "Check your downloads folder." });
          }}
        />
        <ActionRow
          icon={Settings2}
          title="Export settings"
          description="Just your profile and preferences (risk, notifications, security, advanced) as JSON — no trades or journal content."
          actionLabel="Export"
          onAction={() => {
            exportSettingsJson(state);
            toast.success("Settings exported", { description: "Check your downloads folder." });
          }}
        />
      </SettingsCard>

      <SettingsCard title="Import" hint="Nothing is overwritten without your confirmation" icon={Upload} className="space-y-2.5">
        <ActionRow
          icon={ListTree}
          title="Import trade history"
          description="Bring in a CSV export from MT4/MT5, cTrader, or your prop-firm dashboard."
          actionLabel="Import"
          onAction={() => setImportTradesOpen(true)}
        />
        <ActionRow
          icon={FileJson}
          title="Import data"
          description="Restore a full workspace or settings backup previously exported from this app. You'll preview what will change before anything is applied."
          actionLabel="Import"
          onAction={() => setImportWorkspaceOpen(true)}
        />
      </SettingsCard>

      <SettingsCard title="Danger zone" hint="Destructive — each action needs confirmation" icon={ShieldAlert} className="space-y-2.5 border-loss/25">
        <ActionRow
          icon={RotateCcw}
          title="Reset settings"
          description="Restores risk, notifications, security, advanced, and backup preferences to their defaults. Profile, trades, and journal are unaffected."
          actionLabel="Reset settings"
          destructive
          confirmTitle="Reset settings?"
          confirmDescription="This restores risk, notifications, security, advanced, and backup preferences to their built-in defaults. Your profile, trades, and journal are not affected."
          onAction={() => {
            resetPreferences();
            toast.success("Settings reset to default");
          }}
        />
        <ActionRow
          icon={Trash2}
          title="Clear trades"
          description="Removes every logged trade for this account. Profile and settings stay intact."
          actionLabel="Clear trades"
          destructive
          confirmTitle="Clear all trades?"
          confirmDescription="This permanently deletes every trade logged for this account. Your profile, watchlist, and challenge settings are unaffected."
          onAction={() => {
            clearTrades();
            toast.success("All trades cleared");
          }}
        />
        <ActionRow
          icon={Wallet}
          title="Reset workspace"
          description="Wipes trades, journal, and profile, then reloads the workspace with sample demo data so you can explore from a clean slate."
          actionLabel="Reset workspace"
          destructive
          confirmTitle="Reset workspace?"
          confirmDescription="This replaces your current trades, journal entries, and profile with the built-in demo dataset. This can't be undone."
          onAction={() => {
            reset();
            toast.success("Workspace reset with demo data");
          }}
        />
        <ActionRow
          icon={Database}
          title="Delete local data"
          description="Permanently erases everything stored for this account in this browser — trades, journal, profile, and settings — and signs you out."
          actionLabel="Delete local data"
          destructive
          onAction={() => setDeleteLocalOpen(true)}
        />
      </SettingsCard>

      <ExportDialog open={exportOpen} onOpenChange={setExportOpen} />
      <ImportDialog open={importTradesOpen} onOpenChange={setImportTradesOpen} />
      <ImportWorkspaceDialog open={importWorkspaceOpen} onOpenChange={setImportWorkspaceOpen} />
      <TypedConfirmDialog
        open={deleteLocalOpen}
        onOpenChange={setDeleteLocalOpen}
        title="Delete local data?"
        expected="DELETE"
        confirmLabel="Delete local data"
        icon={Trash2}
        description={
          <>
            This can't be undone. This permanently erases every trade, journal entry, rule, connected account,
            and setting stored for{" "}
            <span className="font-medium text-foreground">{user?.email ?? "this account"}</span> in this
            browser (key <code className="rounded bg-surface-2/60 px-1 py-0.5 font-mono text-[11px]">{keyFor(user?.email ?? null)}</code>),
            and signs you out. Export a backup first if you want to keep a copy.
          </>
        }
        onConfirm={() => {
          deleteLocalData();
          toast.success("Local data deleted");
          logout();
        }}
      />
    </div>
  );
}
