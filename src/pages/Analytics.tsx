import { useMemo } from "react";
import {
  CartesianGrid, Cell, Scatter, ScatterChart, XAxis, YAxis, ZAxis,
} from "recharts";
import { AppShell } from "@/components/AppShell";
import { SectionHead } from "@/components/SectionHead";
import { StatCard } from "@/components/StatCard";
import { BucketChart, ChartPanel, CountChart, DrawdownChart, EdgeScoreRadar, WinRateLine } from "@/components/charts";
import { ChartContainer, ChartTooltip, type ChartConfig } from "@/components/ui/chart";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { analyze, duration, money, pct, signed, WEEKDAYS, type Bucket } from "@/lib/analytics";
import { pricePrecision, type DerivedTrade } from "@/lib/trade";
import { useActiveAccount } from "@/lib/accounts";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { usePageTitle } from "@/hooks/use-page-title";
import { Brain, Gauge, ShieldCheck, Sigma, Tags, Timer } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/EmptyState";

type MfeMaePoint = {
  id: string;
  symbol: string;
  mae: number;
  mfe: number;
  maeRaw: number;
  mfeRaw: number;
  profit: number;
  isWin: boolean;
};

const mfeMaeConfig: ChartConfig = {
  mfe: { label: "MFE", color: "var(--color-profit)" },
  mae: { label: "MAE", color: "var(--color-loss)" },
};

/** Builds scatter points from trades that have both MFE and MAE logged; excursions are shown as positive pip magnitudes. */
function useMfeMaePoints(trades: DerivedTrade[]): MfeMaePoint[] {
  return useMemo(
    () =>
      trades
        .filter((t) => t.mfePips != null && t.maePips != null)
        .map((t) => ({
          id: t.id,
          symbol: t.symbol,
          mae: Math.abs(t.maePips as number),
          mfe: Math.abs(t.mfePips as number),
          maeRaw: Math.abs(t.mae as number),
          mfeRaw: Math.abs(t.mfe as number),
          profit: t.profit,
          isWin: t.isWin,
        })),
    [trades],
  );
}

export function AnalyticsPage() {
  usePageTitle("Advanced Analytics");
  const { hydrated } = useStore();
  const { active, isPrimary } = useActiveAccount();
  const a = useMemo(() => analyze(active.trades, active.accountSize), [active.trades, active.accountSize]);

  const weekdayOrder = useMemo(
    () => WEEKDAYS.map((d) => a.byWeekday.find((b) => b.key === d)).filter(Boolean) as Bucket[],
    [a.byWeekday],
  );

  const bestPair = a.byPair[0];
  const worstPair = a.byPair[a.byPair.length - 1];
  const bestSession = a.bySession[0];
  const mfeMaePoints = useMfeMaePoints(a.trades);

  return (
    <AppShell
      title={isPrimary ? "Advanced analytics" : `Advanced analytics · ${active.name}`}
      subtitle={isPrimary ? undefined : `${active.broker} · ${money(active.accountSize, active.currency)} account`}
    >
      {!hydrated ? (
        <div className="space-y-5">
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="panel space-y-3 p-4 sm:p-5">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-7 w-20" />
                <Skeleton className="h-3 w-28" />
              </div>
            ))}
          </section>
          <div className="panel p-5">
            <Skeleton className="h-4 w-48" />
            <Skeleton className="mt-4 h-72 w-full" />
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Expectancy / trade" value={money(a.expectancy)} hint={`${a.avgR.toFixed(2)}R average`} icon={Sigma} tone={a.expectancy >= 0 ? "profit" : "loss"} />
            <StatCard label="Profit factor" value={a.profitFactor === Infinity ? "∞" : a.profitFactor.toFixed(2)} hint={`${money(a.grossWin)} gross win`} icon={Gauge} tone="gold" />
            <StatCard label="Sharpe / Sortino" value={`${a.sharpe.toFixed(2)} / ${a.sortino.toFixed(2)}`} hint="Risk-adjusted performance" icon={Brain} />
            <StatCard label="Rule adherence" value={a.disciplineRate === null ? "—" : pct(a.disciplineRate, 0)} hint={`Broken-rule P&L ${money(a.undisciplinedPnl)}`} icon={ShieldCheck} tone={a.disciplineRate !== null && a.disciplineRate >= 80 ? "profit" : "loss"} />
          </section>

          <ChartPanel title="Underwater / drawdown curve" hint={`Max ${pct(a.maxDrawdownPct, 2)} (${money(-a.maxDrawdown)})`}>
            <DrawdownChart data={a.equityCurve} />
          </ChartPanel>

          <div className="panel grid gap-5 p-5 md:grid-cols-[220px_1fr] md:items-center">
            <div className="flex flex-col items-center justify-center gap-1 md:border-r md:border-border/60 md:pr-5">
              <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Edge score</p>
              <p className={cn("num text-5xl font-bold", a.edgeScore >= 70 ? "text-profit" : a.edgeScore >= 40 ? "text-foreground" : "text-loss")}>
                {a.edgeScore}
              </p>
              <p className="text-xs text-muted-foreground">out of 100</p>
            </div>
            <div>
              <SectionHead title="What it's made of" hint="Blend of win rate, profit factor, payoff, drawdown control, recovery and consistency" />
              <EdgeScoreRadar data={a.edgeScoreComponents.map((c) => ({ label: c.label, score: c.score }))} height={220} />
            </div>
          </div>

          <Tabs defaultValue="instrument">
            <TabsList className="flex-wrap">
              <TabsTrigger value="instrument">Instrument</TabsTrigger>
              <TabsTrigger value="timing">Timing</TabsTrigger>
              <TabsTrigger value="duration">Duration</TabsTrigger>
              <TabsTrigger value="risk">Risk</TabsTrigger>
              <TabsTrigger value="psychology">Psychology</TabsTrigger>
            </TabsList>

            <TabsContent value="instrument" className="mt-4 space-y-4">
              <div className="grid gap-4 xl:grid-cols-2">
                <ChartPanel title="Net P&L by pair" hint={bestPair ? `Best: ${bestPair.key}` : undefined}>
                  <BucketChart data={a.byPair} horizontal height={Math.max(220, a.byPair.length * 34)} />
                </ChartPanel>
                <ChartPanel title="Win rate by pair">
                  <WinRateLine data={a.byPair} height={Math.max(220, 240)} />
                </ChartPanel>
              </div>
              <div className="panel p-5">
                <SectionHead title="Strategy performance" hint="Tag trades with a playbook to populate" />
                {a.byStrategy.length ? <BucketTable rows={a.byStrategy} /> : <Empty />}
              </div>
            </TabsContent>

            <TabsContent value="timing" className="mt-4 space-y-4">
              <div className="grid gap-4 xl:grid-cols-2">
                <ChartPanel title="Session performance" hint={bestSession ? `Strongest: ${bestSession.key}` : undefined} filename="session-performance">
                  <BucketChart data={a.bySession} height={240} />
                </ChartPanel>
                <ChartPanel title="Weekday performance" filename="weekday-performance">
                  <BucketChart data={weekdayOrder} height={240} />
                </ChartPanel>
              </div>
              <ChartPanel title="Entry hour (UTC)" hint="Trade count by hour of day" filename="entry-hour">
                <CountChart data={a.byHour} />
              </ChartPanel>
              <div className="panel p-5">
                <SectionHead title="Session detail" />
                <BucketTable rows={a.bySession} />
              </div>
            </TabsContent>

            <TabsContent value="duration" className="mt-4 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <StatCard label="Avg winning hold" value={duration(a.avgWinDuration)} icon={Timer} tone="profit" />
                <StatCard label="Avg losing hold" value={duration(a.avgLossDuration)} icon={Timer} tone="loss" />
              </div>
              <ChartPanel title="P&L by hold time" hint="How long you're in a trade vs. how it turns out" filename="pnl-by-duration">
                {a.byDuration.length ? <BucketChart data={a.byDuration} height={260} /> : <Empty />}
              </ChartPanel>
              <p className="panel p-4 text-sm text-muted-foreground">
                {a.avgLossDuration > a.avgWinDuration * 1.3
                  ? "You're holding losers noticeably longer than winners — a classic sign of reluctance to cut losses."
                  : a.avgWinDuration > a.avgLossDuration * 1.3
                  ? "You're letting winners run longer than losers — a healthy asymmetry."
                  : "Winning and losing trades run for roughly the same amount of time."}
              </p>
            </TabsContent>

            <TabsContent value="risk" className="mt-4 space-y-4">
              <ChartPanel
                title="MFE / MAE distribution"
                hint="Efficiency of trade management — how far price ran in your favor vs. against you"
                filename="mfe-mae-distribution"
              >
                {mfeMaePoints.length ? <MfeMaeScatterChart data={mfeMaePoints} /> : <Empty />}
              </ChartPanel>
              <div className="grid gap-4 xl:grid-cols-2">
                <ChartPanel title="R multiple distribution" hint={`${pct(a.rCoverage, 0)} of trades carry a stop`} filename="r-multiple-distribution">
                  <CountChart data={a.rBins} height={250} />
                </ChartPanel>
                <div className="panel space-y-3 p-5">
                  <SectionHead title="Risk profile" />
                  <Meter label="Win rate" value={a.winRate} display={pct(a.winRate)} />
                  <Meter label="Day win rate" value={a.dayWinRate} display={pct(a.dayWinRate)} />
                  <Meter label="Drawdown used vs 10%" value={Math.min(100, (a.maxDrawdownPct / 10) * 100)} display={pct(a.maxDrawdownPct, 2)} danger />
                  <div className="grid grid-cols-2 gap-3 pt-2 text-sm">
                    <Kv k="Avg win" v={money(a.avgWin)} tone="profit" />
                    <Kv k="Avg loss" v={money(-a.avgLoss)} tone="loss" />
                    <Kv k="Payoff" v={a.payoff.toFixed(2)} />
                    <Kv k="Max win streak" v={String(a.maxWinStreak)} />
                    <Kv k="Max loss streak" v={String(a.maxLossStreak)} />
                    <Kv k="Recovery factor" v={a.recoveryFactor.toFixed(2)} />
                    <Kv k="Total pips" v={a.totalPips.toFixed(1)} />
                  </div>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="psychology" className="mt-4 space-y-4">
              <div className="grid gap-4 xl:grid-cols-2">
                <ChartPanel title="P&L by emotional state" hint="Entry-state tagging" filename="pnl-by-emotion">
                  {a.byEmotion.length ? <BucketChart data={a.byEmotion} height={240} /> : <Empty />}
                </ChartPanel>
                <ChartPanel title="P&L by tag" filename="pnl-by-tag">
                  {a.byTag.length ? <BucketChart data={a.byTag} horizontal height={Math.max(220, a.byTag.length * 32)} /> : <Empty />}
                </ChartPanel>
              </div>
              <div className="panel p-5">
                <SectionHead title="Discipline impact" />
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-profit/30 bg-profit/8 p-4">
                    <p className="text-xs uppercase tracking-[0.12em] text-muted-foreground">Rules followed</p>
                    <p className="num mt-1 text-2xl font-semibold text-profit">{signed(a.disciplinedPnl)}</p>
                  </div>
                  <div className="rounded-xl border border-loss/30 bg-loss/8 p-4">
                    <p className="text-xs uppercase tracking-[0.12em] text-muted-foreground">Rules broken</p>
                    <p className="num mt-1 text-2xl font-semibold text-loss">{signed(a.undisciplinedPnl)}</p>
                  </div>
                </div>
              </div>
            </TabsContent>
          </Tabs>

          {worstPair && worstPair.profit < 0 && (
            <p className="panel p-4 text-sm text-muted-foreground">
              <span className="text-foreground">Edge note:</span> {worstPair.key} has cost you{" "}
              <span className="text-loss">{money(worstPair.profit)}</span> across {worstPair.count} trades
              ({pct(worstPair.winRate, 0)} win rate). Consider removing it from the playbook or reducing size.
            </p>
          )}
        </div>
      )}
    </AppShell>
  );
}

function MfeMaeScatterChart({ data }: { data: MfeMaePoint[] }) {
  return (
    <ChartContainer config={mfeMaeConfig} className="aspect-auto h-[300px] w-full">
      <ScatterChart margin={{ top: 8, right: 16, left: 4, bottom: 24 }}>
        <CartesianGrid strokeDasharray="3 6" stroke="var(--color-border)" />
        <XAxis
          type="number"
          dataKey="mae"
          name="MAE"
          tickLine={false}
          axisLine={false}
          fontSize={11}
          stroke="var(--color-muted-foreground)"
          label={{
            value: "Max adverse excursion (pips)",
            position: "insideBottom",
            offset: -14,
            fontSize: 11,
            fill: "var(--color-muted-foreground)",
          }}
        />
        <YAxis
          type="number"
          dataKey="mfe"
          name="MFE"
          tickLine={false}
          axisLine={false}
          fontSize={11}
          width={48}
          stroke="var(--color-muted-foreground)"
          label={{
            value: "Max favorable excursion (pips)",
            angle: -90,
            position: "insideLeft",
            fontSize: 11,
            fill: "var(--color-muted-foreground)",
          }}
        />
        <ZAxis type="number" dataKey="profit" range={[36, 220]} name="Size" />
        <ChartTooltip cursor={{ strokeDasharray: "3 3", stroke: "var(--color-border)" }} content={<MfeMaeTooltip />} />
        <Scatter data={data} fillOpacity={0.85}>
          {data.map((d) => (
            <Cell key={d.id} fill={d.isWin ? "var(--color-profit)" : "var(--color-loss)"} />
          ))}
        </Scatter>
      </ScatterChart>
    </ChartContainer>
  );
}

/**
 * Custom tooltip (used via ChartTooltip's `content` prop) so each axis can be shown both in
 * normalized pips and in the instrument's own raw price precision — a 1-decimal pip reading is
 * too coarse for something like XAU/USD where a 0.1 pip is $0.01, so we show both.
 */
function MfeMaeTooltip({ active, payload }: { active?: boolean; payload?: { payload: MfeMaePoint }[] }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  const precision = pricePrecision(p.symbol);
  return (
    <div className="grid min-w-[11rem] gap-1.5 rounded-lg border border-border/50 bg-background px-2.5 py-1.5 text-xs shadow-xl">
      <div className="flex items-center justify-between gap-3 border-b border-border/50 pb-1 font-medium">
        <span>{p.symbol}</span>
        <span className={cn("num", p.isWin ? "text-profit" : "text-loss")}>{signed(p.profit)}</span>
      </div>
      <div className="flex items-center justify-between gap-3">
        <span className="text-muted-foreground">MFE</span>
        <span className="num font-medium text-profit">
          {p.mfe.toFixed(1)} pips · {p.mfeRaw.toFixed(precision)}
        </span>
      </div>
      <div className="flex items-center justify-between gap-3">
        <span className="text-muted-foreground">MAE</span>
        <span className="num font-medium text-loss">
          {p.mae.toFixed(1)} pips · {p.maeRaw.toFixed(precision)}
        </span>
      </div>
    </div>
  );
}

function BucketTable({ rows }: { rows: Bucket[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[520px] text-sm">
        <thead>
          <tr className="border-b border-border/70 text-left text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
            <th className="py-2 font-medium">Name</th>
            <th className="py-2 text-right font-medium">Trades</th>
            <th className="py-2 text-right font-medium">Win rate</th>
            <th className="py-2 text-right font-medium">Pips</th>
            <th className="py-2 text-right font-medium">Net P&L</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="border-b border-border/40">
              <td className="py-2.5 font-medium">{r.key}</td>
              <td className="num py-2.5 text-right">{r.count}</td>
              <td className="num py-2.5 text-right">{pct(r.winRate, 0)}</td>
              <td className="num py-2.5 text-right">{r.pips.toFixed(1)}</td>
              <td className={cn("num py-2.5 text-right font-semibold", r.profit >= 0 ? "text-profit" : "text-loss")}>
                {signed(r.profit)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Meter({ label, value, display, danger }: { label: string; value: number; display: string; danger?: boolean }) {
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between text-sm">
        <span className="text-muted-foreground">{label}</span>
        <span className="num font-medium">{display}</span>
      </div>
      <Progress value={value} className={cn("h-2", danger && value > 70 && "[&>div]:bg-loss")} />
    </div>
  );
}

function Kv({ k, v, tone }: { k: string; v: string; tone?: "profit" | "loss" }) {
  return (
    <div className="rounded-lg border border-border/60 px-3 py-2">
      <p className="text-[11px] text-muted-foreground">{k}</p>
      <p className={cn("num text-sm font-semibold", tone === "profit" && "text-profit", tone === "loss" && "text-loss")}>{v}</p>
    </div>
  );
}

function Empty() {
  return (
    <EmptyState
      icon={Tags}
      title="Not enough tagged data yet"
      description="Tag trades with a strategy, emotion, or setup to see the breakdown here."
      compact
    />
  );
}
