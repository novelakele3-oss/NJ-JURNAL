import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity, ArrowUpRight, Flame, Gauge, Layers, Percent, Plus, ShieldCheck, Target, TrendingUp, Upload, Wallet,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StatCard } from "@/components/StatCard";
import { SectionHead } from "@/components/SectionHead";
import { DailyPnlChart, EquityChart, ChartPanel, WinLossDonut } from "@/components/charts";
import { TradeDialog } from "@/components/TradeDialog";
import { ImportDialog } from "@/components/ImportDialog";
import { AddAccountDialog } from "@/components/AddAccountDialog";
import { MultiAccountDashboard } from "@/components/MultiAccountDashboard";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { analyze, assetClassBreakdown, duration, evaluateChallenge, money, pct, signed } from "@/lib/analytics";
import { useActiveAccount } from "@/lib/accounts";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { usePageTitle } from "@/hooks/use-page-title";
import { Skeleton } from "@/components/ui/skeleton";

export function DashboardPage() {
  usePageTitle("Dashboard");
  const { state, hydrated, removeAccount } = useStore();
  const { accounts, active, isPrimary, setActiveAccount } = useActiveAccount();
  const [addOpen, setAddOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [addAccountOpen, setAddAccountOpen] = useState(false);

  const a = useMemo(
    () => analyze(active.trades, active.accountSize),
    [active.trades, active.accountSize],
  );
  const challenge =
    isPrimary && state.profile.challenge?.enabled
      ? evaluateChallenge(a, state.profile.challenge, active.accountSize)
      : null;

  const recent = [...a.trades].reverse().slice(0, 6);
  const last30 = a.dailyPnL.slice(-30);
  const assetClasses = useMemo(() => assetClassBreakdown(a.trades), [a.trades]);

  return (
    <AppShell
      title={isPrimary ? "Dashboard" : `Dashboard · ${active.name}`}
      subtitle={isPrimary ? undefined : `${active.broker} · ${money(active.accountSize, active.currency)} account`}
      actions={
        isPrimary ? (
          <>
            <Button variant="outline" size="sm" onClick={() => setImportOpen(true)}>
              <Upload className="h-4 w-4" /> Import
            </Button>
            <Button size="sm" onClick={() => setAddOpen(true)}>
              <Plus className="h-4 w-4" /> Log trade
            </Button>
          </>
        ) : undefined
      }
    >
      {!hydrated ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="panel space-y-3 p-4 sm:p-5">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-7 w-16" />
            </div>
          ))}
        </div>
      ) : a.totalTrades === 0 ? (
        isPrimary ? (
          <EmptyState onAdd={() => setAddOpen(true)} onImport={() => setImportOpen(true)} />
        ) : (
          <div className="panel flex flex-col items-center gap-3 px-6 py-20 text-center">
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-primary/12 ring-1 ring-primary/25">
              <Wallet className="h-6 w-6 text-primary" strokeWidth={2} />
            </span>
            <h2 className="font-display text-2xl font-bold">No trades on {active.name} yet</h2>
            <p className="max-w-md text-sm text-muted-foreground">
              This account has no imported trade history. Switch back to your main journal to log
              trades, or re-add this account with a CSV import.
            </p>
          </div>
        )
      ) : (
        <div className="space-y-5">
          {/* Hero */}
          <section className="panel relative overflow-hidden p-5 sm:p-7">
            <div className="relative z-10 flex flex-wrap items-end justify-between gap-6">
              <div>
                <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                  Net account P&amp;L
                </p>
                <p
                  className={cn(
                    "num mt-2 text-4xl font-bold sm:text-5xl",
                    a.totalProfit >= 0 ? "text-profit" : "text-loss",
                  )}
                >
                  {signed(a.totalProfit)}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Badge variant="outline" className="border-primary/40 text-primary">
                    <ArrowUpRight className="mr-1 h-3 w-3" /> {pct(a.accountYield, 2)} return
                  </Badge>
                  <Badge variant="outline">Equity {money(a.equity)}</Badge>
                  <Badge variant="outline">
                    {a.currentStreak >= 0 ? `${a.currentStreak} win streak` : `${Math.abs(a.currentStreak)} loss streak`}
                  </Badge>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-6">
                <MiniStat label="Win rate" value={pct(a.winRate)} />
                <MiniStat label="Profit factor" value={a.profitFactor === Infinity ? "∞" : a.profitFactor.toFixed(2)} />
                <MiniStat label="Expectancy" value={money(a.expectancy)} />
              </div>
            </div>
          </section>

          {/* Stats */}
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Trades" value={String(a.totalTrades)} hint={`${a.totalWins}W / ${a.totalLosses}L`} icon={Activity} />
            <StatCard label="Avg win" value={money(a.avgWin)} hint={`Avg loss ${money(-a.avgLoss)}`} icon={TrendingUp} tone="profit" />
            <StatCard label="Max drawdown" value={pct(a.maxDrawdownPct, 2)} hint={money(-a.maxDrawdown)} icon={Gauge} tone="loss" />
            <StatCard label="Avg R multiple" value={`${a.avgR.toFixed(2)}R`} hint={`${pct(a.rCoverage, 0)} of trades have a stop`} icon={Target} tone="gold" />
            <StatCard label="Payoff ratio" value={a.payoff.toFixed(2)} hint="Avg win ÷ avg loss" icon={Percent} />
            <StatCard label="Day win rate" value={pct(a.dayWinRate)} hint={`${a.winningDays}/${a.activeDays} green days`} icon={Wallet} />
            <StatCard label="Best streak" value={`${a.maxWinStreak} wins`} hint={`Worst ${a.maxLossStreak} losses`} icon={Flame} />
            <StatCard
              label="Discipline"
              value={a.disciplineRate === null ? "—" : pct(a.disciplineRate, 0)}
              hint={a.disciplineRate === null ? "Tag rules on trades" : `${money(a.undisciplinedPnl)} from broken rules`}
              icon={ShieldCheck}
              tone={a.disciplineRate !== null && a.disciplineRate >= 80 ? "profit" : "neutral"}
            />
          </section>

          {/* Win / loss distribution */}
          <WinLossCard
            wins={a.totalWins}
            losses={a.totalLosses}
            winRate={a.winRate}
            avgWinDuration={a.avgWinDuration}
            avgLossDuration={a.avgLossDuration}
            assetClasses={assetClasses}
          />

          {/* Multi-account exposure */}
          <section>
            <SectionHead
              title="Accounts"
              hint="Your live journal plus connected prop-firm / broker accounts"
              actions={
                <Button variant="outline" size="sm" onClick={() => setAddAccountOpen(true)}>
                  <Plus className="h-4 w-4" /> Add account
                </Button>
              }
            />
            <MultiAccountDashboard
              accounts={accounts}
              activeId={active.id}
              onSelectAccount={setActiveAccount}
              onRemoveAccount={removeAccount}
            />
          </section>

          {/* Charts */}
          <section className="grid gap-4 xl:grid-cols-3">
            <ChartPanel title="Equity curve" hint={`${a.activeDays} active trading days`} className="xl:col-span-2">
              <EquityChart data={a.equityCurve} />
            </ChartPanel>
            <div className="panel p-5">
              <SectionHead title="Avg hold" hint="Time in market" />
              <div className="space-y-3">
                <p className="num text-3xl font-semibold">{duration(a.avgHolding)}</p>
                <Row label="Total pips" value={a.totalPips.toFixed(1)} />
                <Row label="Total volume" value={`${a.totalLots.toFixed(2)} lots`} />
                <Row label="Sharpe (per trade)" value={a.sharpe.toFixed(2)} />
                <Row label="Sortino" value={a.sortino.toFixed(2)} />
                <Row label="Best day" value={signed(a.bestDay?.profit ?? 0)} tone="profit" />
                <Row label="Worst day" value={signed(a.worstDay?.profit ?? 0)} tone="loss" />
              </div>
            </div>
          </section>

          {challenge && (
            <section className="panel p-5">
              <SectionHead
                title={`${state.profile.challenge?.phase} objectives`}
                hint={challenge.passed ? "All objectives met" : `${money(challenge.remaining)} to target`}
              />
              <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
                <Objective label="Profit target" value={pct(challenge.progressPct, 0)} progress={challenge.progressPct} caption={`${money(a.totalProfit)} / ${money(challenge.target)}`} />
                <Objective label="Daily loss used" value={pct(challenge.dailyUsedPct, 0)} progress={challenge.dailyUsedPct} danger caption={`Worst day ${money(challenge.worstDayLoss)} of ${money(-challenge.dailyLimit)}`} />
                <Objective label="Max drawdown used" value={pct(challenge.ddUsedPct, 0)} progress={challenge.ddUsedPct} danger caption={`${money(-a.maxDrawdown)} of ${money(-challenge.ddLimit)}`} />
                <Objective label="Trading days" value={`${challenge.daysDone}/${challenge.daysRequired}`} progress={challenge.daysPct} caption="Minimum required days" />
              </div>
              {challenge.breaches.length > 0 && (
                <p className="mt-4 rounded-xl border border-loss/40 bg-loss/10 px-3 py-2 text-sm text-loss">
                  {challenge.breaches.join(" · ")}
                </p>
              )}
            </section>
          )}

          <section className="grid gap-4 xl:grid-cols-3">
            <ChartPanel title="Daily P&L" hint="Last 30 trading days" className="xl:col-span-2">
              <DailyPnlChart data={last30} />
            </ChartPanel>
            <div className="panel p-5">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-display text-sm font-semibold">Recent trades</h3>
                <Link to="/trades" className="text-xs text-primary hover:underline">
                  View all
                </Link>
              </div>
              <div className="stagger-in space-y-2">
                {recent.map((t) => (
                  <div key={t.id} className="lift flex items-center justify-between rounded-xl border border-border/70 bg-surface-2/40 px-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {t.symbol}{" "}
                        <span className={cn("text-xs uppercase", t.direction === "buy" ? "text-profit" : "text-loss")}>
                          {t.direction}
                        </span>
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {t.date} · {duration(t.holdingMinutes)}
                      </p>
                    </div>
                    <p className={cn("num text-sm font-semibold", t.isWin ? "text-profit" : "text-loss")}>
                      {signed(t.profit)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>
      )}

      <TradeDialog open={addOpen} onOpenChange={setAddOpen} />
      <ImportDialog open={importOpen} onOpenChange={setImportOpen} />
      <AddAccountDialog open={addAccountOpen} onOpenChange={setAddAccountOpen} />
    </AppShell>
  );
}

function WinLossCard({
  wins,
  losses,
  winRate,
  avgWinDuration,
  avgLossDuration,
  assetClasses,
}: {
  wins: number;
  losses: number;
  winRate: number;
  avgWinDuration: number;
  avgLossDuration: number;
  assetClasses: { key: string; count: number; profit: number }[];
}) {
  return (
    <section className="panel p-5 sm:p-6">
      <div className="mb-5 flex items-center gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-profit/12 text-profit ring-1 ring-profit/25">
          <Layers className="h-4 w-4" strokeWidth={2.2} />
        </span>
        <div>
          <h3 className="font-display text-sm font-semibold">Win / Loss Distribution</h3>
          <p className="text-xs text-muted-foreground">Ratio of winning to losing trades</p>
        </div>
      </div>

      <div className="grid gap-6 sm:grid-cols-2 sm:items-center">
        <div className="mx-auto w-full max-w-[220px]">
          <WinLossDonut wins={wins} losses={losses} />
        </div>
        <div className="flex flex-col justify-center gap-2.5">
          <div className="mb-1 flex items-baseline gap-2">
            <p className="num text-2xl font-bold">{pct(winRate, 0)}</p>
            <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Win rate</p>
          </div>
          <LegendRow tone="profit" label="Winning trades" value={wins} hint={`Avg hold ${duration(avgWinDuration)}`} />
          <LegendRow tone="loss" label="Losing trades" value={losses} hint={`Avg hold ${duration(avgLossDuration)}`} />
        </div>
      </div>

      <div className="my-5 border-t border-border/60" />

      <p className="mb-3 text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
        PnL by asset class
      </p>
      <div className="stagger-in space-y-1">
        {assetClasses.length === 0 ? (
          <p className="text-sm text-muted-foreground">No closed trades yet.</p>
        ) : (
          assetClasses.map((b) => (
            <div
              key={b.key}
              className="lift flex items-center justify-between rounded-lg px-1.5 py-2 text-sm hover:bg-surface-2/40"
            >
              <span className="text-foreground/90">
                {b.key}{" "}
                <span className="text-xs text-muted-foreground">({b.count})</span>
              </span>
              <span className={cn("num font-semibold", b.profit >= 0 ? "text-profit" : "text-loss")}>
                {signed(b.profit)}
              </span>
            </div>
          ))
        )}
      </div>
    </section>
  );
}

function LegendRow({
  tone,
  label,
  value,
  hint,
}: {
  tone: "profit" | "loss";
  label: string;
  value: number;
  hint?: string;
}) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-border/60 bg-surface-2/40 px-3 py-2.5">
      <div className="flex items-center gap-2">
        <span className={cn("h-2.5 w-2.5 rounded-full", tone === "profit" ? "bg-profit" : "bg-loss")} />
        <div>
          <p className="text-sm text-muted-foreground">{label}</p>
          {hint && <p className="text-[11px] text-muted-foreground/70">{hint}</p>}
        </div>
      </div>
      <span className={cn("num text-sm font-semibold", tone === "profit" ? "text-profit" : "text-loss")}>
        {value}
      </span>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
      <p className="num mt-1 text-xl font-semibold">{value}</p>
    </div>
  );
}

function Row({ label, value, tone }: { label: string; value: string; tone?: "profit" | "loss" }) {
  return (
    <div className="flex items-center justify-between border-t border-border/60 pt-2 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className={cn("num font-medium", tone === "profit" && "text-profit", tone === "loss" && "text-loss")}>
        {value}
      </span>
    </div>
  );
}

function Objective({
  label, value, progress, caption, danger,
}: {
  label: string; value: string; progress: number; caption: string; danger?: boolean;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between">
        <p className="text-xs uppercase tracking-[0.12em] text-muted-foreground">{label}</p>
        <p className="num text-sm font-semibold">{value}</p>
      </div>
      <Progress
        value={progress}
        className={cn("h-2", danger && progress > 70 && "[&>div]:bg-loss")}
      />
      <p className="text-[11px] text-muted-foreground">{caption}</p>
    </div>
  );
}

function EmptyState({ onAdd, onImport }: { onAdd: () => void; onImport: () => void }) {
  return (
    <div className="panel flex flex-col items-center gap-4 px-6 py-20 text-center">
      <span className="empty-icon-float grid h-14 w-14 place-items-center rounded-2xl bg-primary/12 ring-1 ring-primary/25">
        <Wallet className="h-6 w-6 text-primary" strokeWidth={2} />
      </span>
      <h2 className="font-display text-2xl font-bold">Your journal is empty</h2>
      <p className="max-w-md text-sm text-muted-foreground">
        Import a CSV from your broker or prop firm, or log your first trade manually to unlock the
        analytics engine.
      </p>
      <div className="flex gap-2">
        <Button variant="outline" onClick={onImport}>
          <Upload className="h-4 w-4" /> Import CSV
        </Button>
        <Button onClick={onAdd}>
          <Plus className="h-4 w-4" /> Log trade
        </Button>
      </div>
    </div>
  );
}
