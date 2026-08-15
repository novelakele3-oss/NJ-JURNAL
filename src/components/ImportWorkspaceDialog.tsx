import { useRef, useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle, Check, FileJson, Loader2, ShieldCheck, TriangleAlert, UploadCloud,
} from "lucide-react";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { useStore, type JournalEntry, type Profile, type Preferences, type Rule } from "@/lib/store";
import type { Account } from "@/lib/accounts";
import type { Trade } from "@/lib/trade";

/** The shape written by exportWorkspaceJson / exportSettingsJson in lib/export.ts. Kept loose
 *  (fields optional) here because this is untrusted, user-supplied input — every field is
 *  re-checked before use rather than trusted from the type alone. */
type ParsedBackup = {
  __app?: unknown;
  __type?: unknown;
  version?: unknown;
  exportedAt?: unknown;
  data?: {
    profile?: Profile;
    preferences?: Preferences;
    trades?: Trade[];
    entries?: JournalEntry[];
    rules?: Rule[];
    manualAccounts?: Account[];
    removedAccountIds?: string[];
    activeAccountId?: string;
  };
};

type ValidatedBackup = {
  kind: "workspace-backup" | "settings-backup";
  exportedAt: string | null;
  profile: Profile | null;
  preferences: Preferences | null;
  trades: Trade[];
  entries: JournalEntry[];
  rules: Rule[] | null;
  manualAccounts: Account[] | null;
};

type Step = "select" | "preview" | "importing" | "result";

function validate(raw: string): { ok: true; backup: ValidatedBackup } | { ok: false; error: string } {
  let parsed: ParsedBackup;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: "That file isn't valid JSON. Export a backup from Data & Backup and try that file." };
  }

  if (parsed.__app !== "NonJournal Pro" || (parsed.__type !== "workspace-backup" && parsed.__type !== "settings-backup")) {
    return { ok: false, error: "This doesn't look like a NonJournal Pro backup file." };
  }
  if (typeof parsed.version !== "number") {
    return { ok: false, error: "This backup file is missing a version and can't be trusted." };
  }
  if (!parsed.data || typeof parsed.data !== "object") {
    return { ok: false, error: "This backup file has no data to import." };
  }
  const d = parsed.data;
  if (!d.profile || !d.preferences) {
    return { ok: false, error: "This backup file is missing profile or settings data." };
  }

  return {
    ok: true,
    backup: {
      kind: parsed.__type,
      exportedAt: typeof parsed.exportedAt === "string" ? parsed.exportedAt : null,
      profile: d.profile,
      preferences: d.preferences,
      trades: Array.isArray(d.trades) ? d.trades : [],
      entries: Array.isArray(d.entries) ? d.entries : [],
      rules: Array.isArray(d.rules) ? d.rules : null,
      manualAccounts: Array.isArray(d.manualAccounts) ? d.manualAccounts : null,
    },
  };
}

export function ImportWorkspaceDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const { state, addTrades, upsertEntry, update } = useStore();
  const [step, setStep] = useState<Step>("select");
  const [error, setError] = useState<string | null>(null);
  const [backup, setBackup] = useState<ValidatedBackup | null>(null);
  const [importTradesAndJournal, setImportTradesAndJournal] = useState(true);
  const [applySettings, setApplySettings] = useState(false);
  const [result, setResult] = useState<{ tradesAdded: number; entriesAdded: number; settingsApplied: boolean } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const reset = () => {
    setStep("select");
    setError(null);
    setBackup(null);
    setImportTradesAndJournal(true);
    setApplySettings(false);
    setResult(null);
  };

  const close = (v: boolean) => {
    onOpenChange(v);
    if (!v) window.setTimeout(reset, 200);
  };

  const handleFile = async (file: File) => {
    setError(null);
    const text = await file.text();
    const outcome = validate(text);
    if (!outcome.ok) {
      setError(outcome.error);
      toast.error("Couldn't read that file", { description: outcome.error });
      return;
    }
    setBackup(outcome.backup);
    // Nothing importable by default for a settings-only file until the user opts in.
    setApplySettings(outcome.backup.kind === "settings-backup");
    setStep("preview");
  };

  // Conflict detection: how much of the incoming data overlaps with what's already here.
  const existingTradeIds = new Set(state.trades.map((t) => t.id));
  const newTrades = backup ? backup.trades.filter((t) => !existingTradeIds.has(t.id)) : [];
  const skippedTrades = backup ? backup.trades.length - newTrades.length : 0;

  const existingEntryIds = new Set(state.entries.map((e) => e.id));
  const overwrittenEntries = backup ? backup.entries.filter((e) => existingEntryIds.has(e.id)).length : 0;
  const newEntries = backup ? backup.entries.length - overwrittenEntries : 0;

  const hasTradesOrJournal = !!backup && (backup.trades.length > 0 || backup.entries.length > 0);
  const nothingSelected = !(importTradesAndJournal && hasTradesOrJournal) && !applySettings;

  const runImport = async () => {
    if (!backup || nothingSelected) return;
    setStep("importing");
    await new Promise((r) => setTimeout(r, 450)); // matches the deliberate pause used by exports
    try {
      let tradesAdded = 0;
      let entriesAdded = 0;

      if (importTradesAndJournal) {
        if (backup.trades.length) {
          addTrades(backup.trades);
          tradesAdded = newTrades.length;
        }
        if (backup.entries.length) {
          for (const e of backup.entries) upsertEntry(e);
          entriesAdded = backup.entries.length;
        }
      }

      if (applySettings) {
        update({
          profile: backup.profile ?? state.profile,
          preferences: backup.preferences ?? state.preferences,
          ...(backup.rules ? { rules: backup.rules } : {}),
          ...(backup.manualAccounts ? { manualAccounts: backup.manualAccounts } : {}),
        });
      }

      setResult({ tradesAdded, entriesAdded, settingsApplied: applySettings });
      setStep("result");
      toast.success("Import complete");
    } catch (err) {
      console.error(err);
      setError("Something went wrong applying this backup. Nothing further was changed.");
      setStep("preview");
      toast.error("Import failed", { description: "Please try again." });
    }
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-w-lg">
        {step === "select" && (
          <>
            <DialogHeader>
              <DialogTitle className="font-display">Import data</DialogTitle>
              <DialogDescription>
                Restore a full workspace or settings backup previously exported from this app.
              </DialogDescription>
            </DialogHeader>

            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="group press flex w-full flex-col items-center gap-2 rounded-2xl border border-dashed border-border bg-surface-2/40 px-6 py-8 text-center transition-all duration-200 hover:border-primary/50 hover:bg-primary/5"
            >
              <UploadCloud className="h-7 w-7 text-primary transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:-translate-y-1" />
              <span className="text-sm font-medium">Choose a backup file</span>
              <span className="text-xs text-muted-foreground">
                A .json file exported from Data &amp; Backup (full workspace or settings only)
              </span>
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) await handleFile(f);
                e.target.value = "";
              }}
            />

            {error && (
              <div className="flex items-start gap-2.5 rounded-xl border border-loss/40 bg-loss/10 px-3.5 py-3 text-xs text-loss">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <DialogFooter>
              <Button variant="ghost" onClick={() => close(false)}>Cancel</Button>
            </DialogFooter>
          </>
        )}

        {step === "preview" && backup && (
          <>
            <DialogHeader>
              <DialogTitle className="font-display flex items-center gap-2">
                <FileJson className="h-4.5 w-4.5 text-primary" />
                {backup.kind === "workspace-backup" ? "Full workspace backup" : "Settings backup"}
              </DialogTitle>
              <DialogDescription>
                {backup.exportedAt ? `Exported ${new Date(backup.exportedAt).toLocaleString()}` : "Export date unknown"}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3">
              {hasTradesOrJournal && (
                <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border/60 bg-surface-2/30 px-3.5 py-3">
                  <Checkbox
                    checked={importTradesAndJournal}
                    onCheckedChange={(v) => setImportTradesAndJournal(v === true)}
                    className="mt-0.5"
                  />
                  <div className="min-w-0 flex-1 text-sm">
                    <p className="font-medium">Trades &amp; journal entries</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                      {backup.trades.length} trade{backup.trades.length === 1 ? "" : "s"} in file
                      {skippedTrades > 0 && <> · {skippedTrades} already logged (skipped)</>}
                      {newTrades.length > 0 && <> · {newTrades.length} new</>}
                      {backup.entries.length > 0 && (
                        <>
                          {" "}· {backup.entries.length} journal entr{backup.entries.length === 1 ? "y" : "ies"}
                          {overwrittenEntries > 0 && <>, {overwrittenEntries} will be overwritten</>}
                          {newEntries > 0 && <>, {newEntries} new</>}
                        </>
                      )}
                    </p>
                  </div>
                </label>
              )}

              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border/60 bg-surface-2/30 px-3.5 py-3">
                <Checkbox
                  checked={applySettings}
                  onCheckedChange={(v) => setApplySettings(v === true)}
                  className="mt-0.5"
                />
                <div className="min-w-0 flex-1 text-sm">
                  <p className="font-medium">Profile &amp; settings</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                    Replaces your current profile, risk rules, notifications, security, advanced, and backup
                    preferences{backup.rules ? ", playbook rules," : ""}
                    {backup.manualAccounts ? " and connected accounts" : ""} with the values from this file.
                  </p>
                </div>
              </label>

              {applySettings && (
                <div className="flex items-start gap-2.5 rounded-xl border border-gold/40 bg-gold/10 px-3.5 py-3 text-xs text-gold">
                  <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>This overwrites your current profile and settings. Trades and journal entries are not affected by this option.</span>
                </div>
              )}

              {!hasTradesOrJournal && backup.kind === "workspace-backup" && (
                <p className="text-xs text-muted-foreground">This backup has no trades or journal entries to import.</p>
              )}
            </div>

            {error && (
              <div className="flex items-start gap-2.5 rounded-xl border border-loss/40 bg-loss/10 px-3.5 py-3 text-xs text-loss">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <DialogFooter>
              <Button variant="ghost" onClick={reset}>Back</Button>
              <Button disabled={nothingSelected} onClick={runImport}>
                <Check className="h-3.5 w-3.5" /> Import
              </Button>
            </DialogFooter>
          </>
        )}

        {step === "importing" && (
          <div className="flex flex-col items-center gap-3 py-10 text-center">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
            <p className="text-sm font-medium">Importing…</p>
          </div>
        )}

        {step === "result" && result && (
          <>
            <DialogHeader>
              <div className="mb-1 grid h-10 w-10 place-items-center rounded-xl bg-profit/10 ring-1 ring-profit/30">
                <ShieldCheck className="h-4.5 w-4.5 text-profit" strokeWidth={2.2} />
              </div>
              <DialogTitle className="font-display">Import complete</DialogTitle>
              <DialogDescription>
                {result.tradesAdded === 0 && result.entriesAdded === 0 && !result.settingsApplied
                  ? "Nothing new was added."
                  : "Here's what changed:"}
              </DialogDescription>
            </DialogHeader>

            <ul className="space-y-1.5 text-sm">
              {result.tradesAdded > 0 && <li>• {result.tradesAdded} new trade{result.tradesAdded === 1 ? "" : "s"} added</li>}
              {result.entriesAdded > 0 && <li>• {result.entriesAdded} journal entr{result.entriesAdded === 1 ? "y" : "ies"} imported</li>}
              {result.settingsApplied && <li>• Profile &amp; settings applied</li>}
              {result.tradesAdded === 0 && result.entriesAdded === 0 && !result.settingsApplied && (
                <li className="text-muted-foreground">Everything in this file was already up to date.</li>
              )}
            </ul>

            <DialogFooter>
              <Button onClick={() => close(false)} className={cn("w-full sm:w-auto")}>Done</Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
