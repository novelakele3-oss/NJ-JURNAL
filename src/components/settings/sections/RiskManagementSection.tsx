import { useMemo } from "react";
import { toast } from "sonner";
import { Flame, Gauge, Info, Layers, RotateCcw, ShieldAlert, Sparkles, Wallet } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { analyze, money, pct } from "@/lib/analytics";
import { useActiveAccount } from "@/lib/accounts";
import { DEFAULT_PREFERENCES, useStore, type RiskPreferences } from "@/lib/store";
import { cn } from "@/lib/utils";
import { ActionRow, Field, SelectField, SettingsCard, ToggleRow } from "../shared";

const SIZING_OPTIONS: { value: RiskPreferences["positionSizing"]; label: string }[] = [
  { value: "fixed", label: "Fixed lot size" },
  { value: "percent-equity", label: "% of equity" },
  { value: "volatility", label: "Volatility-adjusted" },
];

/** Clamp a numeric input into a valid range, falling back to `fallback` when the input isn't a number. */
function clamp(raw: string, min: number, max: number, fallback: number, round = false) {
  const n = Number(raw);
  if (raw === "" || Number.isNaN(n)) return fallback;
  const v = Math.min(max, Math.max(min, n));
  return round ? Math.round(v) : v;
}

function SnapshotTile({
  label,
  value,
  hint,
  tone = "neutral",
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "neutral" | "loss";
}) {
  return (
    <div className="rounded-xl border border-border/60 bg-surface-2/40 p-3.5">
      <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-muted-foreground">{label}</p>
      <p className={cn("num mt-1 text-lg font-semibold", tone === "loss" ? "text-loss" : "text-foreground")}>
        {value}
      </p>
      {hint && <p className="mt-0.5 text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function RiskManagementSection() {
  const { state, update } = useStore();
  const { active } = useActiveAccount();
  const risk = state.preferences.risk;
  const p = state.profile;

  const setRisk = (patch: Partial<RiskPreferences>) =>
    update({ preferences: { ...state.preferences, risk: { ...risk, ...patch } } });
  const setRiskPerTrade = (riskPerTrade: number) => update({ profile: { ...p, riskPerTrade } });

  // Reuses the exact same analytics pipeline the Dashboard and Risk Calculator use — no
  // parallel calculation system, just the account's real size, currency, and trade history.
  const a = useMemo(() => analyze(active.trades, active.accountSize), [active.trades, active.accountSize]);

  const riskAmount = active.accountSize * (p.riskPerTrade / 100);
  const dailyLossLimitAmount = active.accountSize * (risk.maxDailyLossPct / 100);
  const maxDrawdownAmount = active.accountSize * (risk.maxDrawdownPct / 100);

  // Validation — no negatives, no impossible percentages, no NaN (clamp() below guarantees
  // this on commit; these flags catch anything already in state, e.g. from an older save).
  const riskInvalid = !isFinite(p.riskPerTrade) || p.riskPerTrade < 0 || p.riskPerTrade > 100;
  const maxRiskInvalid = !isFinite(risk.maxRiskPct) || risk.maxRiskPct < 0 || risk.maxRiskPct > 100;
  const dailyInvalid = !isFinite(risk.maxDailyLossPct) || risk.maxDailyLossPct < 0 || risk.maxDailyLossPct > 100;
  const weeklyInvalid = !isFinite(risk.maxWeeklyLossPct) || risk.maxWeeklyLossPct < 0 || risk.maxWeeklyLossPct > 100;
  const drawdownInvalid = !isFinite(risk.maxDrawdownPct) || risk.maxDrawdownPct < 0 || risk.maxDrawdownPct > 100;
  const consecInvalid = !isFinite(risk.maxConsecutiveLosses) || risk.maxConsecutiveLosses < 1;
  const tradesPerDayInvalid = !isFinite(risk.maxTradesPerDay) || risk.maxTradesPerDay < 1;
  const openPosInvalid = !isFinite(risk.maxOpenPositions) || risk.maxOpenPositions < 1;

  // Neutral, non-alarming notices for configurations that are valid but unusual — never phrased
  // as a guarantee about outcomes, just a heads-up to double-check intent.
  const warnings = useMemo(() => {
    const notes: string[] = [];
    if (!riskInvalid && !maxRiskInvalid && risk.maxRiskPct > 0 && p.riskPerTrade > risk.maxRiskPct) {
      notes.push("Default risk per trade is above your configured maximum risk ceiling.");
    }
    if (!dailyInvalid && !weeklyInvalid && risk.maxDailyLossPct > risk.maxWeeklyLossPct) {
      notes.push("Daily loss limit is larger than the weekly loss limit — check this is intentional.");
    }
    if (!drawdownInvalid && !dailyInvalid && risk.maxDrawdownPct < risk.maxDailyLossPct) {
      notes.push("Max drawdown is smaller than the daily loss limit, which makes the daily limit unreachable.");
    }
    if (risk.maxTradesPerDay > 0 && risk.maxOpenPositions > risk.maxTradesPerDay) {
      notes.push("Max open positions exceeds max trades per day.");
    }
    return notes;
  }, [risk, p.riskPerTrade, riskInvalid, maxRiskInvalid, dailyInvalid, weeklyInvalid, drawdownInvalid]);

  const resetRisk = () => {
    try {
      setRisk(DEFAULT_PREFERENCES.risk);
      toast.success("Risk management reset to defaults");
    } catch {
      toast.error("Couldn't reset risk settings — try again");
    }
  };

  return (
    <div className="space-y-4">
      <SettingsCard
        title="Risk snapshot"
        hint="Live values from your account and the limits below — same numbers as the Dashboard and Risk Calculator"
        icon={Gauge}
        actions={
          <Badge className="border-transparent bg-primary/15 text-[10px] font-semibold uppercase tracking-wide text-primary">
            Premium
          </Badge>
        }
      >
        <div className="grid gap-3 sm:grid-cols-3">
          <SnapshotTile label="Account size" value={money(active.accountSize, p.currency)} />
          <SnapshotTile label="Risk %" value={pct(p.riskPerTrade, 2)} />
          <SnapshotTile label="Risk amount" value={money(riskAmount, p.currency)} tone="loss" />
          <SnapshotTile
            label="Daily loss limit"
            value={money(dailyLossLimitAmount, p.currency)}
            hint={`${pct(risk.maxDailyLossPct, 1)} of account`}
            tone="loss"
          />
          <SnapshotTile
            label="Max drawdown"
            value={money(maxDrawdownAmount, p.currency)}
            hint={`Current: ${pct(a.maxDrawdownPct, 1)}`}
            tone="loss"
          />
          <SnapshotTile label="Max trades / day" value={String(risk.maxTradesPerDay)} />
        </div>
        <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
          <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
          These figures describe your configured limits, not a promise of results — hitting a limit doesn't
          guarantee an account is safe, and staying under one doesn't guarantee profitability.
        </p>
      </SettingsCard>

      {warnings.length > 0 && (
        <div className="panel flex items-start gap-2.5 border-primary/20 bg-primary/[0.04] p-4 text-xs text-muted-foreground">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
          <div className="space-y-1">
            {warnings.map((w) => (
              <p key={w}>{w}</p>
            ))}
          </div>
        </div>
      )}

      <SettingsCard title="Per-trade risk" icon={Wallet} hint="How much of the account a single trade can risk">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Risk per trade (%)" hint="Default risk used to size new trades — shared with Trading Preferences">
            <Input
              type="number"
              step="0.05"
              min={0}
              max={100}
              value={p.riskPerTrade}
              onChange={(e) => setRiskPerTrade(Number(e.target.value) || 0)}
              onBlur={(e) => setRiskPerTrade(clamp(e.target.value, 0, 100, p.riskPerTrade))}
              aria-invalid={riskInvalid}
              className={cn(riskInvalid && "border-loss/60 focus-visible:ring-loss/40")}
            />
            {riskInvalid && <p className="text-xs text-loss">Enter a value between 0 and 100.</p>}
          </Field>
          <Field label="Maximum risk (%)" hint="Hard ceiling — the app treats anything above this as excessive">
            <Input
              type="number"
              step="0.05"
              min={0}
              max={100}
              value={risk.maxRiskPct}
              onChange={(e) => setRisk({ maxRiskPct: Number(e.target.value) || 0 })}
              onBlur={(e) => setRisk({ maxRiskPct: clamp(e.target.value, 0, 100, DEFAULT_PREFERENCES.risk.maxRiskPct) })}
              aria-invalid={maxRiskInvalid}
              className={cn(maxRiskInvalid && "border-loss/60 focus-visible:ring-loss/40")}
            />
            {maxRiskInvalid && <p className="text-xs text-loss">Enter a value between 0 and 100.</p>}
          </Field>
        </div>
      </SettingsCard>

      <SettingsCard
        title="Loss limits"
        icon={ShieldAlert}
        hint="Soft limits the app can warn you about — enforced by discipline, not a broker connection"
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Daily loss limit (%)">
            <Input
              type="number"
              step="0.5"
              min={0}
              max={100}
              value={risk.maxDailyLossPct}
              onChange={(e) => setRisk({ maxDailyLossPct: Number(e.target.value) || 0 })}
              onBlur={(e) => setRisk({ maxDailyLossPct: clamp(e.target.value, 0, 100, DEFAULT_PREFERENCES.risk.maxDailyLossPct) })}
              aria-invalid={dailyInvalid}
              className={cn(dailyInvalid && "border-loss/60 focus-visible:ring-loss/40")}
            />
            {dailyInvalid && <p className="text-xs text-loss">Enter a value between 0 and 100.</p>}
          </Field>
          <Field label="Weekly loss limit (%)">
            <Input
              type="number"
              step="0.5"
              min={0}
              max={100}
              value={risk.maxWeeklyLossPct}
              onChange={(e) => setRisk({ maxWeeklyLossPct: Number(e.target.value) || 0 })}
              onBlur={(e) => setRisk({ maxWeeklyLossPct: clamp(e.target.value, 0, 100, DEFAULT_PREFERENCES.risk.maxWeeklyLossPct) })}
              aria-invalid={weeklyInvalid}
              className={cn(weeklyInvalid && "border-loss/60 focus-visible:ring-loss/40")}
            />
            {weeklyInvalid && <p className="text-xs text-loss">Enter a value between 0 and 100.</p>}
          </Field>
          <Field label="Maximum drawdown (%)">
            <Input
              type="number"
              step="0.5"
              min={0}
              max={100}
              value={risk.maxDrawdownPct}
              onChange={(e) => setRisk({ maxDrawdownPct: Number(e.target.value) || 0 })}
              onBlur={(e) => setRisk({ maxDrawdownPct: clamp(e.target.value, 0, 100, DEFAULT_PREFERENCES.risk.maxDrawdownPct) })}
              aria-invalid={drawdownInvalid}
              className={cn(drawdownInvalid && "border-loss/60 focus-visible:ring-loss/40")}
            />
            {drawdownInvalid && <p className="text-xs text-loss">Enter a value between 0 and 100.</p>}
          </Field>
        </div>
      </SettingsCard>

      <SettingsCard title="Trading limits" icon={Layers} hint="Caps on activity, independent of P&L">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Max consecutive losses" hint="Warn to stop trading after this many losses in a row">
            <Input
              type="number"
              step="1"
              min={1}
              value={risk.maxConsecutiveLosses}
              onChange={(e) => setRisk({ maxConsecutiveLosses: Number(e.target.value) || 0 })}
              onBlur={(e) =>
                setRisk({
                  maxConsecutiveLosses: clamp(e.target.value, 1, 100, DEFAULT_PREFERENCES.risk.maxConsecutiveLosses, true),
                })
              }
              aria-invalid={consecInvalid}
              className={cn(consecInvalid && "border-loss/60 focus-visible:ring-loss/40")}
            />
            {consecInvalid && <p className="text-xs text-loss">Enter a whole number of at least 1.</p>}
          </Field>
          <Field label="Max trades per day">
            <Input
              type="number"
              step="1"
              min={1}
              value={risk.maxTradesPerDay}
              onChange={(e) => setRisk({ maxTradesPerDay: Number(e.target.value) || 0 })}
              onBlur={(e) =>
                setRisk({ maxTradesPerDay: clamp(e.target.value, 1, 200, DEFAULT_PREFERENCES.risk.maxTradesPerDay, true) })
              }
              aria-invalid={tradesPerDayInvalid}
              className={cn(tradesPerDayInvalid && "border-loss/60 focus-visible:ring-loss/40")}
            />
            {tradesPerDayInvalid && <p className="text-xs text-loss">Enter a whole number of at least 1.</p>}
          </Field>
          <Field label="Max open positions">
            <Input
              type="number"
              step="1"
              min={1}
              value={risk.maxOpenPositions}
              onChange={(e) => setRisk({ maxOpenPositions: Number(e.target.value) || 1 })}
              onBlur={(e) =>
                setRisk({ maxOpenPositions: clamp(e.target.value, 1, 100, DEFAULT_PREFERENCES.risk.maxOpenPositions, true) })
              }
              aria-invalid={openPosInvalid}
              className={cn(openPosInvalid && "border-loss/60 focus-visible:ring-loss/40")}
            />
            {openPosInvalid && <p className="text-xs text-loss">Enter a whole number of at least 1.</p>}
          </Field>
        </div>
        <SelectField
          label="Position sizing method"
          value={risk.positionSizing}
          onValueChange={(v) => setRisk({ positionSizing: v })}
          options={SIZING_OPTIONS}
        />
        <ToggleRow
          icon={Flame}
          title="Warn me on risk breach"
          description="Flag it on the Dashboard when a daily, weekly, drawdown, or activity limit is crossed"
          checked={risk.warnOnBreach}
          onCheckedChange={(v) => setRisk({ warnOnBreach: v })}
        />
      </SettingsCard>

      <SettingsCard title="Reset" hint="Only affects the limits above" className="space-y-2.5">
        <ActionRow
          icon={RotateCcw}
          title="Reset risk management"
          description="Restores every limit on this page — risk %, loss limits, drawdown, consecutive losses, trades per day, open positions, and sizing method — to the app's built-in defaults. Your profile and logged trades are unaffected."
          actionLabel="Reset limits"
          destructive
          confirmTitle="Reset risk management?"
          confirmDescription="This restores every risk limit back to the app's built-in values. It doesn't touch your profile, watchlist, or any trade you've already logged."
          onAction={resetRisk}
        />
      </SettingsCard>
    </div>
  );
}
