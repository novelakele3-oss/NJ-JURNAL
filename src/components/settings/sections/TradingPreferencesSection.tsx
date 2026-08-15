import { useMemo } from "react";
import { toast } from "sonner";
import { RotateCcw, SlidersHorizontal, Target } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  DEFAULT_PREFERENCES,
  DEFAULT_PROFILE,
  useStore,
  type OrderType,
  type TradeDefaults,
} from "@/lib/store";
import type { Direction, Session } from "@/lib/trade";
import { cn } from "@/lib/utils";
import { ActionRow, Field, SelectField, SettingsCard } from "../shared";

const TIMEFRAMES = ["1m", "5m", "15m", "30m", "1H", "4H", "Daily", "Weekly"];

const ORDER_TYPES: { value: OrderType; label: string }[] = [
  { value: "market", label: "Market" },
  { value: "limit", label: "Limit" },
  { value: "stop", label: "Stop" },
  { value: "stop-limit", label: "Stop-limit" },
];

const SESSIONS: Session[] = ["Asian", "London", "London / New York", "New York"];

const SETUP_SUGGESTIONS = [
  "Breakout", "Reversal", "Pullback / retest", "Range play", "Trend continuation", "Liquidity sweep", "News play",
];

const TAG_OPTIONS = ["A+ setup", "B setup", "counter-trend", "scaled in", "early exit", "news", "backtested", "revenge"];

/** Clamp a numeric input into a valid range, falling back to `fallback` when the input isn't a number. */
function clamp(raw: string, min: number, max: number, fallback: number) {
  const n = Number(raw);
  if (raw === "" || Number.isNaN(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function TradingPreferencesSection() {
  const { state, update } = useStore();
  const p = state.profile;
  const td = state.preferences.tradeDefaults;

  const setRiskPerTrade = (riskPerTrade: number) => update({ profile: { ...p, riskPerTrade } });
  const setDefaults = (patch: Partial<TradeDefaults>) =>
    update({ preferences: { ...state.preferences, tradeDefaults: { ...td, ...patch } } });

  const strategyHistory = useMemo(
    () => Array.from(new Set(state.trades.map((t) => t.strategy).filter((s): s is string => !!s?.trim()))),
    [state.trades],
  );

  const riskInvalid = p.riskPerTrade < 0 || p.riskPerTrade > 100;
  const rrInvalid = td.targetRR <= 0 || td.targetRR > 50;

  const resetDefaults = () => {
    try {
      update({
        profile: { ...p, riskPerTrade: DEFAULT_PROFILE.riskPerTrade },
        preferences: { ...state.preferences, tradeDefaults: DEFAULT_PREFERENCES.tradeDefaults },
      });
      toast.success("Trading defaults reset");
    } catch {
      toast.error("Couldn't reset trading defaults — try again");
    }
  };

  return (
    <div className="space-y-4">
      <SettingsCard
        title="Trading preferences"
        hint="Applies to your primary account across Dashboard, Analytics, and the risk calculator"
        icon={SlidersHorizontal}
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Account size">
            <Input
              type="number"
              value={p.accountSize}
              onChange={(e) => update({ profile: { ...p, accountSize: Number(e.target.value) || 0 } })}
            />
          </Field>
          <Field
            label="Risk / trade (%)"
            hint="Default risk used to size new trades and the risk calculator"
          >
            <Input
              type="number"
              step="0.05"
              min={0}
              max={100}
              value={p.riskPerTrade}
              onChange={(e) => setRiskPerTrade(Number(e.target.value) || 0)}
              onBlur={(e) => setRiskPerTrade(clamp(e.target.value, 0, 100, DEFAULT_PROFILE.riskPerTrade))}
              aria-invalid={riskInvalid}
              className={cn(riskInvalid && "border-loss/60 focus-visible:ring-loss/40")}
            />
            {riskInvalid && <p className="text-xs text-loss">Enter a value between 0 and 100.</p>}
          </Field>
          <Field label="Default R:R" hint="Target reward-to-risk used to pre-fill new trades">
            <Input
              type="number"
              step="0.1"
              min={0.1}
              max={50}
              value={td.targetRR}
              onChange={(e) => setDefaults({ targetRR: Number(e.target.value) || 0 })}
              onBlur={(e) => setDefaults({ targetRR: clamp(e.target.value, 0.1, 50, DEFAULT_PREFERENCES.tradeDefaults.targetRR) })}
              aria-invalid={rrInvalid}
              className={cn(rrInvalid && "border-loss/60 focus-visible:ring-loss/40")}
            />
            {rrInvalid && <p className="text-xs text-loss">Enter a value between 0.1 and 50.</p>}
          </Field>
        </div>
      </SettingsCard>

      <SettingsCard
        title="Default trade setup"
        hint="Pre-fills a new trade with the choices you make most often — nothing here is locked in, just a head start"
        icon={Target}
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <SelectField
            label="Default timeframe"
            hint="Chart timeframe you plan from"
            value={td.timeframe}
            onValueChange={(v) => setDefaults({ timeframe: v })}
            options={TIMEFRAMES.map((t) => ({ value: t, label: t }))}
          />
          <SelectField
            label="Default order type"
            hint="How you usually enter"
            value={td.orderType}
            onValueChange={(v: OrderType) => setDefaults({ orderType: v })}
            options={ORDER_TYPES}
          />
          <SelectField
            label="Default trading session"
            hint="Session you trade most"
            value={td.session}
            onValueChange={(v: Session) => setDefaults({ session: v })}
            options={SESSIONS.map((s) => ({ value: s, label: s }))}
          />
        </div>

        <Field label="Default trade direction" hint="Starting bias for a new trade — always editable per trade">
          <div className="flex gap-2">
            {(["buy", "sell"] as Direction[]).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDefaults({ direction: d })}
                className={cn(
                  "flex-1 rounded-lg border border-border py-2 text-sm font-medium capitalize transition-colors",
                  td.direction === d
                    ? d === "buy"
                      ? "border-profit/50 bg-profit/15 text-profit"
                      : "border-loss/50 bg-loss/15 text-loss"
                    : "text-muted-foreground hover:bg-accent",
                )}
              >
                {d}
              </button>
            ))}
          </div>
        </Field>

        <Field label="Default strategy / playbook" hint="Free text — shown first when logging a new trade">
          <Input
            value={td.strategy}
            list="strategy-history"
            placeholder="e.g. London liquidity sweep"
            onChange={(e) => setDefaults({ strategy: e.target.value })}
          />
          <datalist id="strategy-history">
            {strategyHistory.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </Field>

        <Field label="Default setup" hint="The pattern or condition you're trading — distinct from your overall strategy">
          <Input
            value={td.setup}
            list="setup-suggestions"
            placeholder="e.g. Breakout"
            onChange={(e) => setDefaults({ setup: e.target.value })}
          />
          <datalist id="setup-suggestions">
            {SETUP_SUGGESTIONS.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </Field>

        <div className="space-y-2">
          <Label>Default tags</Label>
          <p className="text-xs text-muted-foreground">Pre-selected tags for a new trade — toggle any off per trade</p>
          <div className="flex flex-wrap gap-2">
            {TAG_OPTIONS.map((t) => {
              const on = td.tags.includes(t);
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setDefaults({ tags: on ? td.tags.filter((x) => x !== t) : [...td.tags, t] })}
                >
                  <Badge variant={on ? "default" : "outline"} className="cursor-pointer">
                    {t}
                  </Badge>
                </button>
              );
            })}
          </div>
        </div>
      </SettingsCard>

      <SettingsCard title="Reset" hint="Only affects the defaults above" className="space-y-2.5">
        <ActionRow
          icon={RotateCcw}
          title="Reset trading defaults"
          description="Restores risk %, R:R, timeframe, order type, session, strategy, setup, and tags to their built-in defaults. Your profile, watchlist, and logged trades are unaffected — for a full workspace reset, see Data & Backup."
          actionLabel="Reset defaults"
          destructive
          confirmTitle="Reset trading defaults?"
          confirmDescription="This restores every default on this page back to the app's built-in values. It doesn't touch your profile, watchlist, or any trade you've already logged."
          onAction={resetDefaults}
        />
      </SettingsCard>
    </div>
  );
}
