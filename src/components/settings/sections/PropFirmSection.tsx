import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  AlertCircle,
  Building2,
  CalendarDays,
  Pencil,
  RotateCcw,
  Save,
  Target,
  Trophy,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { analyze, evaluateChallenge, money, pct, type ChallengeConfig } from "@/lib/analytics";
import { useActiveAccount } from "@/lib/accounts";
import { DEFAULT_PROFILE, useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { ActionRow, Field, SettingsCard, ToggleRow } from "../shared";

const BASE_CHALLENGE: ChallengeConfig = DEFAULT_PROFILE.challenge!;

type Draft = {
  propFirm: string;
  challengeName: string;
  phase: string;
  startingBalance: string;
  profitTargetPct: string;
  dailyLossPct: string;
  maxDrawdownPct: string;
  minTradingDays: string;
  startDate: string;
  endDate: string;
};

function toDraft(cfg: ChallengeConfig): Draft {
  return {
    propFirm: cfg.propFirm ?? "",
    challengeName: cfg.challengeName ?? "",
    phase: cfg.phase ?? "",
    startingBalance: String(cfg.startingBalance ?? BASE_CHALLENGE.startingBalance ?? 0),
    profitTargetPct: String(cfg.profitTargetPct ?? 0),
    dailyLossPct: String(cfg.dailyLossPct ?? 0),
    maxDrawdownPct: String(cfg.maxDrawdownPct ?? 0),
    minTradingDays: String(cfg.minTradingDays ?? 0),
    startDate: cfg.startDate ?? "",
    endDate: cfg.endDate ?? "",
  };
}

/** Parses + validates a draft. Returns field-level errors and, when clean, the config patch to save. */
function validateDraft(d: Draft): { errors: Partial<Record<keyof Draft, string>>; patch?: Partial<ChallengeConfig> } {
  const errors: Partial<Record<keyof Draft, string>> = {};
  const num = (raw: string) => (raw.trim() === "" ? NaN : Number(raw));

  const startingBalance = num(d.startingBalance);
  if (!isFinite(startingBalance) || startingBalance <= 0) {
    errors.startingBalance = "Enter a starting balance greater than 0.";
  }

  const pctFields: { key: keyof Draft; label: string }[] = [
    { key: "profitTargetPct", label: "Profit target" },
    { key: "dailyLossPct", label: "Daily loss limit" },
    { key: "maxDrawdownPct", label: "Max drawdown" },
  ];
  for (const { key, label } of pctFields) {
    const v = num(d[key]);
    if (!isFinite(v) || v < 0 || v > 100) {
      errors[key] = `${label} must be between 0 and 100.`;
    }
  }

  const minTradingDays = num(d.minTradingDays);
  if (!isFinite(minTradingDays) || minTradingDays < 0 || !Number.isInteger(minTradingDays)) {
    errors.minTradingDays = "Enter a whole number of 0 or more.";
  }

  if (d.startDate && d.endDate && d.startDate > d.endDate) {
    errors.endDate = "End date must be on or after the start date.";
  }

  if (Object.keys(errors).length > 0) return { errors };

  return {
    errors: {},
    patch: {
      propFirm: d.propFirm.trim(),
      challengeName: d.challengeName.trim(),
      phase: d.phase.trim() || "Phase 1",
      startingBalance,
      profitTargetPct: num(d.profitTargetPct),
      dailyLossPct: num(d.dailyLossPct),
      maxDrawdownPct: num(d.maxDrawdownPct),
      minTradingDays,
      startDate: d.startDate,
      endDate: d.endDate,
    },
  };
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-border/50 py-2 text-sm last:border-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="num font-medium text-foreground">{value}</span>
    </div>
  );
}

export function PropFirmSection() {
  const { state, update } = useStore();
  const { active } = useActiveAccount();
  const p = state.profile;
  const ch: ChallengeConfig = useMemo(() => ({ ...BASE_CHALLENGE, ...p.challenge }), [p.challenge]);

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Draft>(() => toDraft(ch));
  const [errors, setErrors] = useState<Partial<Record<keyof Draft, string>>>({});

  const setD = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));

  const setEnabled = (enabled: boolean) => update({ profile: { ...p, challenge: { ...ch, enabled } } });

  const startEdit = () => {
    setDraft(toDraft(ch));
    setErrors({});
    setEditing(true);
  };

  const cancelEdit = () => {
    setErrors({});
    setEditing(false);
  };

  const saveEdit = () => {
    const { errors: nextErrors, patch } = validateDraft(draft);
    setErrors(nextErrors);
    if (!patch) {
      toast.error("Fix the highlighted fields before saving");
      return;
    }
    try {
      update({ profile: { ...p, challenge: { ...ch, ...patch } } });
      toast.success("Challenge rules saved");
      setEditing(false);
    } catch {
      toast.error("Couldn't save challenge rules — try again");
    }
  };

  const resetChallenge = () => {
    try {
      update({ profile: { ...p, challenge: { ...BASE_CHALLENGE, enabled: ch.enabled } } });
      setDraft(toDraft(BASE_CHALLENGE));
      setErrors({});
      setEditing(false);
      toast.success("Challenge rules reset to defaults");
    } catch {
      toast.error("Couldn't reset challenge rules — try again");
    }
  };

  // Reuses the exact same evaluateChallenge() the Dashboard's challenge widget uses, against the
  // account currently in scope — so "progress" here is always real, never a separate estimate.
  const a = useMemo(() => analyze(active.trades, active.accountSize), [active.trades, active.accountSize]);
  const evalResult = useMemo(
    () => (ch.enabled ? evaluateChallenge(a, ch, ch.startingBalance || active.accountSize) : null),
    [a, ch, active.accountSize],
  );

  return (
    <div className="space-y-4">
      {p.accountType !== "prop" && (
        <div className="panel border-primary/20 bg-primary/[0.04] p-4 text-xs text-muted-foreground">
          Your primary account is set up as a broker account under{" "}
          <span className="font-medium text-foreground">Profile</span>. Challenge tracking still works if you
          enable it below, but it's built for prop firm evaluations.
        </div>
      )}

      <SettingsCard title="Challenge tracking" icon={Trophy}>
        <ToggleRow
          title="Track challenge on dashboard"
          description="Shows the objectives panel on your Dashboard using the rules configured below"
          checked={!!ch.enabled}
          onCheckedChange={setEnabled}
        />
      </SettingsCard>

      <SettingsCard
        title="Challenge rules summary"
        hint="The rules actually configured for this challenge — editing below is the only way to change them"
        icon={Building2}
        actions={
          !editing ? (
            <Button variant="outline" size="sm" onClick={startEdit}>
              <Pencil className="h-3.5 w-3.5" /> Edit
            </Button>
          ) : (
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={cancelEdit}>
                <X className="h-3.5 w-3.5" /> Cancel
              </Button>
              <Button size="sm" onClick={saveEdit}>
                <Save className="h-3.5 w-3.5" /> Save
              </Button>
            </div>
          )
        }
      >
        {!editing ? (
          <>
            <div className="rounded-xl border border-border/60 bg-surface-2/30 p-4">
              <SummaryRow label="Prop firm" value={ch.propFirm?.trim() || "—"} />
              <SummaryRow label="Challenge name" value={ch.challengeName?.trim() || "—"} />
              <SummaryRow label="Phase" value={ch.phase || "—"} />
              <SummaryRow label="Starting balance" value={money(ch.startingBalance ?? 0, p.currency)} />
              <SummaryRow label="Profit target" value={`${pct(ch.profitTargetPct, 1)} · ${money((ch.profitTargetPct / 100) * (ch.startingBalance ?? 0), p.currency)}`} />
              <SummaryRow label="Daily loss limit" value={`${pct(ch.dailyLossPct, 1)} · ${money((ch.dailyLossPct / 100) * (ch.startingBalance ?? 0), p.currency)}`} />
              <SummaryRow label="Max drawdown" value={`${pct(ch.maxDrawdownPct, 1)} · ${money((ch.maxDrawdownPct / 100) * (ch.startingBalance ?? 0), p.currency)}`} />
              <SummaryRow label="Minimum trading days" value={String(ch.minTradingDays)} />
              <SummaryRow label="Start date" value={ch.startDate || "Not set"} />
              <SummaryRow label="End date" value={ch.endDate || "Not set"} />
            </div>

            {evalResult && (
              <div className="rounded-xl border border-border/60 bg-surface-2/30 p-4">
                <div className="mb-2 flex items-center justify-between">
                  <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                    <Target className="h-3.5 w-3.5" /> Live progress
                  </p>
                  <Badge
                    className={cn(
                      "border-transparent",
                      evalResult.passed
                        ? "bg-profit/15 text-profit"
                        : evalResult.breaches.length > 0
                          ? "bg-loss/15 text-loss"
                          : "bg-primary/15 text-primary",
                    )}
                  >
                    {evalResult.passed ? "Objectives met" : evalResult.breaches.length > 0 ? "Breached" : "In progress"}
                  </Badge>
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Profit target</span>
                    <span>{money(a.totalProfit, p.currency)} / {money(evalResult.target, p.currency)}</span>
                  </div>
                  <Progress value={evalResult.progressPct} className="h-1.5" />
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  {evalResult.daysDone}/{evalResult.daysRequired} minimum trading days ·{" "}
                  {evalResult.breaches.length > 0 ? evalResult.breaches.join(" · ") : "No limit breaches so far"}
                </p>
                <p className="mt-2 text-[11px] text-muted-foreground">
                  Pulled live from your logged trades — the same numbers shown on the Dashboard, never a simulated
                  or placeholder progress.
                </p>
              </div>
            )}
          </>
        ) : (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Prop firm">
                <Input value={draft.propFirm} onChange={(e) => setD({ propFirm: e.target.value })} placeholder="e.g. FTMO" />
              </Field>
              <Field label="Challenge name">
                <Input
                  value={draft.challengeName}
                  onChange={(e) => setD({ challengeName: e.target.value })}
                  placeholder="e.g. Standard Challenge"
                />
              </Field>
              <Field label="Phase">
                <Input value={draft.phase} onChange={(e) => setD({ phase: e.target.value })} placeholder="e.g. Phase 1" />
              </Field>
              <Field label="Starting balance">
                <Input
                  type="number"
                  min={0}
                  value={draft.startingBalance}
                  onChange={(e) => setD({ startingBalance: e.target.value })}
                  aria-invalid={!!errors.startingBalance}
                  className={cn(errors.startingBalance && "border-loss/60 focus-visible:ring-loss/40")}
                />
                {errors.startingBalance && <p className="text-xs text-loss">{errors.startingBalance}</p>}
              </Field>
              <Field label="Profit target (%)">
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={draft.profitTargetPct}
                  onChange={(e) => setD({ profitTargetPct: e.target.value })}
                  aria-invalid={!!errors.profitTargetPct}
                  className={cn(errors.profitTargetPct && "border-loss/60 focus-visible:ring-loss/40")}
                />
                {errors.profitTargetPct && <p className="text-xs text-loss">{errors.profitTargetPct}</p>}
              </Field>
              <Field label="Daily loss limit (%)">
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={draft.dailyLossPct}
                  onChange={(e) => setD({ dailyLossPct: e.target.value })}
                  aria-invalid={!!errors.dailyLossPct}
                  className={cn(errors.dailyLossPct && "border-loss/60 focus-visible:ring-loss/40")}
                />
                {errors.dailyLossPct && <p className="text-xs text-loss">{errors.dailyLossPct}</p>}
              </Field>
              <Field label="Max drawdown (%)">
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={draft.maxDrawdownPct}
                  onChange={(e) => setD({ maxDrawdownPct: e.target.value })}
                  aria-invalid={!!errors.maxDrawdownPct}
                  className={cn(errors.maxDrawdownPct && "border-loss/60 focus-visible:ring-loss/40")}
                />
                {errors.maxDrawdownPct && <p className="text-xs text-loss">{errors.maxDrawdownPct}</p>}
              </Field>
              <Field label="Min trading days">
                <Input
                  type="number"
                  min={0}
                  step={1}
                  value={draft.minTradingDays}
                  onChange={(e) => setD({ minTradingDays: e.target.value })}
                  aria-invalid={!!errors.minTradingDays}
                  className={cn(errors.minTradingDays && "border-loss/60 focus-visible:ring-loss/40")}
                />
                {errors.minTradingDays && <p className="text-xs text-loss">{errors.minTradingDays}</p>}
              </Field>
              <Field label="Start date">
                <Input
                  type="date"
                  value={draft.startDate}
                  onChange={(e) => setD({ startDate: e.target.value })}
                />
              </Field>
              <Field label="End date">
                <Input
                  type="date"
                  value={draft.endDate}
                  onChange={(e) => setD({ endDate: e.target.value })}
                  aria-invalid={!!errors.endDate}
                  className={cn(errors.endDate && "border-loss/60 focus-visible:ring-loss/40")}
                />
                {errors.endDate && <p className="text-xs text-loss">{errors.endDate}</p>}
              </Field>
            </div>

            {Object.keys(errors).length > 0 && (
              <div className="flex items-start gap-2 rounded-xl border border-loss/40 bg-loss/10 p-3 text-xs text-loss">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>Some fields need a valid value before this can be saved — see the highlighted fields above.</span>
              </div>
            )}
          </div>
        )}
      </SettingsCard>

      <SettingsCard title="Reset" hint="Restores the rules above only" icon={CalendarDays} className="space-y-2.5">
        <ActionRow
          icon={RotateCcw}
          title="Reset challenge rules"
          description="Restores prop firm, challenge name, phase, starting balance, targets, limits, and dates to the app's built-in defaults. Doesn't touch your logged trades or dashboard tracking toggle."
          actionLabel="Reset rules"
          destructive
          confirmTitle="Reset challenge rules?"
          confirmDescription="This restores every configured challenge rule back to the app's built-in values. It doesn't touch your logged trades."
          onAction={resetChallenge}
        />
      </SettingsCard>
    </div>
  );
}
