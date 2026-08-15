import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Crosshair,
  Gauge,
  Info,
  Percent,
  RefreshCcw,
  Scale,
  Shield,
  ShieldAlert,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { SectionHead } from "@/components/SectionHead";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { money, pct } from "@/lib/analytics";
import { pipSize } from "@/lib/trade";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { usePageTitle } from "@/hooks/use-page-title";

const RISK_PRESETS = [0.25, 0.5, 1, 2, 3, 5];

type Tier = { label: string; tone: "profit" | "primary" | "loss"; note: string };

function riskTier(p: number): Tier {
  if (p <= 0) return { label: "No risk set", tone: "primary", note: "Enter a risk percentage to size the position." };
  if (p <= 0.5) return { label: "Very conservative", tone: "profit", note: "Well inside standard capital-preservation limits." };
  if (p <= 1) return { label: "Conservative", tone: "profit", note: "The textbook range most funded-account rules require." };
  if (p <= 2) return { label: "Moderate", tone: "primary", note: "Common for experienced discretionary traders." };
  if (p <= 3) return { label: "Aggressive", tone: "loss", note: "A short losing streak will meaningfully dent the account." };
  return { label: "Excessive", tone: "loss", note: "Most prop-firm and risk-management rules would reject this." };
}

function fmtUnits(n: number) {
  if (!isFinite(n) || n <= 0) return "0";
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(n);
}

export function RiskCalculatorPage() {
  usePageTitle("Risk Calculator");
  const { state } = useStore();
  const { profile } = state;

  const [balance, setBalance] = useState(profile.accountSize);
  const [riskPct, setRiskPct] = useState(profile.riskPerTrade);
  const [symbol, setSymbol] = useState(profile.pairs[0] ?? "XAUUSD");
  const [direction, setDirection] = useState<"buy" | "sell">("buy");
  const [entry, setEntry] = useState(0);
  const [sl, setSl] = useState(0);
  const [tp, setTp] = useState(0);
  const [unitsPerLot, setUnitsPerLot] = useState(100000);

  const calc = useMemo(() => {
    const riskAmount = balance * (riskPct / 100);
    const riskDistance = Math.abs(entry - sl);
    const rewardDistance = tp > 0 ? Math.abs(tp - entry) : null;
    const hasRisk = entry > 0 && sl > 0 && riskDistance > 0;

    const positionUnits = hasRisk ? riskAmount / riskDistance : 0;
    const positionLots = unitsPerLot > 0 ? positionUnits / unitsPerLot : 0;

    const pip = pipSize(symbol);
    const riskPips = hasRisk && pip ? riskDistance / pip : null;
    const rewardPips = rewardDistance && pip ? rewardDistance / pip : null;

    const rr = hasRisk && rewardDistance ? rewardDistance / riskDistance : null;
    const potentialProfit = hasRisk && rewardDistance ? positionUnits * rewardDistance : null;
    const potentialLoss = hasRisk ? riskAmount : null;
    const breakevenWinRate = rr !== null ? 100 / (1 + rr) : null;

    const misaligned =
      tp > 0 &&
      entry > 0 &&
      ((direction === "buy" && tp <= entry) || (direction === "sell" && tp >= entry));

    const slMisaligned =
      sl > 0 &&
      entry > 0 &&
      ((direction === "buy" && sl >= entry) || (direction === "sell" && sl <= entry));

    return {
      riskAmount,
      riskDistance,
      rewardDistance,
      hasRisk,
      positionUnits,
      positionLots,
      riskPips,
      rewardPips,
      rr,
      potentialProfit,
      potentialLoss,
      breakevenWinRate,
      misaligned,
      slMisaligned,
    };
  }, [balance, riskPct, entry, sl, tp, unitsPerLot, symbol, direction]);

  const tier = riskTier(riskPct);
  const meterPct = Math.max(0, Math.min(100, (riskPct / 10) * 100));

  const streakLosses = [3, 5, 10].map((n) => ({
    n,
    equity: balance * Math.pow(1 - riskPct / 100, n),
  }));

  return (
    <AppShell title="Risk calculator">
      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        {/* Inputs */}
        <div className="space-y-6">
          <div className="panel p-6">
            <SectionHead
              title="Account & risk"
              hint="How much you're willing to lose on this trade"
              actions={
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setBalance(profile.accountSize);
                    setRiskPct(profile.riskPerTrade);
                  }}
                >
                  <RefreshCcw className="h-3.5 w-3.5" /> Sync from profile
                </Button>
              }
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="flex items-center gap-1.5"><Wallet className="h-3.5 w-3.5" /> Account balance</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={balance}
                  onChange={(e) => setBalance(Number(e.target.value) || 0)}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="flex items-center gap-1.5"><Percent className="h-3.5 w-3.5" /> Risk per trade</Label>
                <Input
                  type="number"
                  step="0.05"
                  value={riskPct}
                  onChange={(e) => setRiskPct(Number(e.target.value) || 0)}
                />
              </div>
            </div>

            <div className="mt-5 space-y-3">
              <Slider
                value={[Math.min(riskPct, 10)]}
                min={0}
                max={10}
                step={0.05}
                onValueChange={([v]) => setRiskPct(v)}
              />
              <div className="flex flex-wrap gap-1.5">
                {RISK_PRESETS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setRiskPct(p)}
                    className={cn(
                      "press rounded-full border px-2.5 py-1 text-xs font-medium transition-all duration-150",
                      riskPct === p
                        ? "border-primary/50 bg-primary/15 text-primary scale-105"
                        : "border-border text-muted-foreground hover:bg-accent hover:border-primary/30",
                    )}
                  >
                    {p}%
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="panel p-6">
            <SectionHead title="Trade setup" hint="Entry, stop loss and take profit" />
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Symbol</Label>
                <Input
                  value={symbol}
                  list="risk-pair-options"
                  onChange={(e) => setSymbol(e.target.value.toUpperCase())}
                />
                <datalist id="risk-pair-options">
                  {profile.pairs.map((p) => (
                    <option key={p} value={p} />
                  ))}
                </datalist>
              </div>
              <div className="space-y-1.5">
                <Label>Direction</Label>
                <div className="flex gap-2">
                  {(["buy", "sell"] as const).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDirection(d)}
                      className={cn(
                        "flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-border py-2 text-sm font-medium capitalize transition-colors",
                        direction === d
                          ? d === "buy"
                            ? "border-profit/50 bg-profit/15 text-profit"
                            : "border-loss/50 bg-loss/15 text-loss"
                          : "text-muted-foreground hover:bg-accent",
                      )}
                    >
                      {d === "buy" ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
                      {d}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="flex items-center gap-1.5"><Crosshair className="h-3.5 w-3.5" /> Entry price</Label>
                <Input type="number" step="0.00001" value={entry || ""} onChange={(e) => setEntry(Number(e.target.value) || 0)} />
              </div>
              <div className="space-y-1.5">
                <Label className="flex items-center gap-1.5"><Shield className="h-3.5 w-3.5" /> Stop loss</Label>
                <Input type="number" step="0.00001" value={sl || ""} onChange={(e) => setSl(Number(e.target.value) || 0)} />
                {calc.slMisaligned && (
                  <p className="flex items-center gap-1 text-[11px] text-loss">
                    <AlertTriangle className="h-3 w-3" /> Stop is on the wrong side of entry for a {direction}.
                  </p>
                )}
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label className="flex items-center gap-1.5"><Target className="h-3.5 w-3.5" /> Take profit <span className="font-normal text-muted-foreground">(optional)</span></Label>
                <Input type="number" step="0.00001" value={tp || ""} onChange={(e) => setTp(Number(e.target.value) || 0)} />
                {calc.misaligned && (
                  <p className="flex items-center gap-1 text-[11px] text-loss">
                    <AlertTriangle className="h-3 w-3" /> Take profit is on the wrong side of entry for a {direction}.
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="panel p-6">
            <SectionHead
              title="Contract size"
              hint="Units per lot — adjust for your broker's specification"
            />
            <div className="max-w-xs space-y-1.5">
              <Label className="flex items-center gap-1.5"><Scale className="h-3.5 w-3.5" /> Units per lot</Label>
              <Input
                type="number"
                step="1"
                value={unitsPerLot}
                onChange={(e) => setUnitsPerLot(Number(e.target.value) || 0)}
              />
              <p className="text-xs text-muted-foreground">
                100,000 for a standard FX lot, 10,000 for mini, 1,000 for micro — set to whatever your broker quotes.
              </p>
            </div>
          </div>
        </div>

        {/* Results */}
        <div className="space-y-4 xl:sticky xl:top-24 xl:self-start">
          <div className="panel relative overflow-hidden p-6">
            <span className="animate-auth-drift pointer-events-none absolute -right-14 -top-14 h-40 w-40 rounded-full bg-primary/10 blur-3xl" />
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">Position size</p>
            {calc.hasRisk ? (
              <>
                <p key={calc.positionLots} className="num mt-2 animate-auth-feedback-in text-3xl font-semibold">{calc.positionLots.toFixed(2)} <span className="text-lg text-muted-foreground">lots</span></p>
                <p className="num mt-1 text-sm text-muted-foreground">{fmtUnits(calc.positionUnits)} units</p>
              </>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">Enter an entry price and stop loss to size the position.</p>
            )}
            <div className="mt-4 grid grid-cols-2 gap-3 border-t border-border/60 pt-4">
              <div>
                <p className="text-[10px] uppercase tracking-[0.1em] text-muted-foreground">Risk amount</p>
                <p className="num mt-0.5 text-sm font-semibold text-loss">{money(calc.riskAmount, profile.currency)}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-[0.1em] text-muted-foreground">Potential reward</p>
                <p className="num mt-0.5 text-sm font-semibold text-profit">
                  {calc.potentialProfit !== null ? money(calc.potentialProfit, profile.currency) : "—"}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-[0.1em] text-muted-foreground">Risk : reward</p>
                <p className="num mt-0.5 text-sm font-semibold">{calc.rr !== null ? `1 : ${calc.rr.toFixed(2)}` : "—"}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-[0.1em] text-muted-foreground">Breakeven win rate</p>
                <p className="num mt-0.5 text-sm font-semibold">
                  {calc.breakevenWinRate !== null ? pct(calc.breakevenWinRate, 0) : "—"}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-[0.1em] text-muted-foreground">Risk in pips</p>
                <p className="num mt-0.5 text-sm font-semibold">{calc.riskPips !== null ? calc.riskPips.toFixed(1) : "—"}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-[0.1em] text-muted-foreground">Reward in pips</p>
                <p className="num mt-0.5 text-sm font-semibold">{calc.rewardPips !== null ? calc.rewardPips.toFixed(1) : "—"}</p>
              </div>
            </div>
          </div>

          {/* Risk meter */}
          <div className="panel p-6">
            <div className="flex items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                <Gauge className="h-3.5 w-3.5" /> Risk level
              </p>
              <Badge
                className={cn(
                  "border-transparent",
                  tier.tone === "profit" && "bg-profit/15 text-profit",
                  tier.tone === "primary" && "bg-primary/15 text-primary",
                  tier.tone === "loss" && "bg-loss/15 text-loss",
                )}
              >
                {tier.label}
              </Badge>
            </div>
            <div className="relative mt-4 h-2 overflow-hidden rounded-full bg-gradient-to-r from-profit/50 via-primary/50 to-loss/60">
              <div
                className="absolute top-1/2 h-3.5 w-3.5 -translate-y-1/2 -translate-x-1/2 rounded-full border-2 border-background bg-foreground shadow"
                style={{ left: `${meterPct}%` }}
              />
            </div>
            <div className="mt-1.5 flex justify-between text-[10px] text-muted-foreground">
              <span>0%</span>
              <span>5%</span>
              <span>10%+</span>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">{tier.note}</p>
          </div>

          {/* Consecutive loss impact */}
          <div className="panel p-6">
            <p className="mb-3 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              <ShieldAlert className="h-3.5 w-3.5" /> If this streak goes wrong
            </p>
            <div className="space-y-2.5">
              {streakLosses.map((s) => {
                const drop = balance - s.equity;
                const dropPct = balance ? (drop / balance) * 100 : 0;
                return (
                  <div key={s.n} className="flex items-center gap-3">
                    <span className="w-16 shrink-0 text-xs text-muted-foreground">{s.n} losses</span>
                    <div className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-border/60">
                      <div
                        className="absolute inset-y-0 left-0 rounded-full bg-loss/60"
                        style={{ width: `${Math.min(100, dropPct)}%` }}
                      />
                    </div>
                    <span className="num w-14 shrink-0 text-right text-xs font-medium text-loss">
                      -{dropPct.toFixed(1)}%
                    </span>
                  </div>
                );
              })}
            </div>
            <p className="mt-3 flex items-start gap-1.5 text-xs text-muted-foreground">
              <Info className="mt-0.5 h-3 w-3 shrink-0" />
              At {pct(riskPct, 2)} risk per trade, {streakLosses[streakLosses.length - 1].n} straight losses would leave the
              account at {money(streakLosses[streakLosses.length - 1].equity, profile.currency)}.
            </p>
          </div>

          <div className="panel flex items-start gap-2.5 p-4 text-xs text-muted-foreground">
            <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
            <span>
              Position size is derived purely from your risk amount and stop distance — it doesn't account for
              margin, leverage limits, or broker-specific pip values. Always cross-check against your platform
              before sizing a live order.
            </span>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
