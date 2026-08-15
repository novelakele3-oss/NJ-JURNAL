import { useMemo, useState } from "react";
import {
  AlertTriangle, BookOpen, CalendarX, ChevronLeft, ChevronRight, Crown, Download, Flame,
  NotebookPen, Star, TrendingDown, TrendingUp,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { EmptyState } from "@/components/EmptyState";
import { ExportDialog } from "@/components/ExportDialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Sheet, SheetContent, SheetDescription, SheetTitle,
} from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { analyze, duration, money, pct, signed } from "@/lib/analytics";
import { useActiveAccount } from "@/lib/accounts";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import type { DerivedTrade } from "@/lib/trade";
import { EMOTIONS } from "@/lib/trade";
import type { CalendarExportCell } from "@/lib/chart-export";
import { usePageTitle } from "@/hooks/use-page-title";

const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

type Cell = { date: string; day: number; inMonth: boolean };

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function ymd(y: number, m: number, d: number) {
  return `${y}-${pad(m + 1)}-${pad(d)}`;
}

function fmtUTC(iso: string) {
  const d = new Date(iso);
  return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
}

function buildCells(y: number, m: number): Cell[] {
  const first = new Date(Date.UTC(y, m, 1));
  const daysInMonth = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const daysInPrev = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const lead = (first.getUTCDay() + 6) % 7;
  const totalCells = Math.ceil((lead + daysInMonth) / 7) * 7;
  const trail = totalCells - lead - daysInMonth;

  const cells: Cell[] = [];
  const pm = m === 0 ? 11 : m - 1;
  const py = m === 0 ? y - 1 : y;
  for (let i = lead - 1; i >= 0; i--) {
    const d = daysInPrev - i;
    cells.push({ date: ymd(py, pm, d), day: d, inMonth: false });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ date: ymd(y, m, d), day: d, inMonth: true });
  }
  const nm = m === 11 ? 0 : m + 1;
  const ny = m === 11 ? y + 1 : y;
  for (let d = 1; d <= trail; d++) {
    cells.push({ date: ymd(ny, nm, d), day: d, inMonth: false });
  }
  return cells;
}

function StatChip({
  label, value, tone = "neutral",
}: { label: string; value: string; tone?: "neutral" | "profit" | "loss" }) {
  return (
    <div className="min-w-[108px] flex-1 rounded-xl border border-border/60 bg-surface-2/50 px-3.5 py-2.5">
      <p className="text-[10px] font-medium uppercase tracking-[0.13em] text-muted-foreground">{label}</p>
      <p
        className={cn(
          "num mt-1 text-[15px] font-semibold",
          tone === "profit" ? "text-profit" : tone === "loss" ? "text-loss" : "text-foreground",
        )}
      >
        {value}
      </p>
    </div>
  );
}

export function CalendarPage() {
  usePageTitle("Performance Calendar");
  const { state, hydrated } = useStore();
  const { active, isPrimary } = useActiveAccount();
  const a = useMemo(() => analyze(active.trades, active.accountSize), [active.trades, active.accountSize]);
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return { y: d.getFullYear(), m: d.getMonth() };
  });
  const [selected, setSelected] = useState<string | null>(null);
  const [exportOpen, setExportOpen] = useState(false);

  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const byDate = useMemo(() => {
    const map = new Map<string, DerivedTrade[]>();
    for (const t of a.trades) map.set(t.date, [...(map.get(t.date) ?? []), t]);
    return map;
  }, [a.trades]);

  const notesByDate = useMemo(() => {
    const map = new Map<string, typeof state.entries>();
    for (const e of state.entries) map.set(e.date, [...(map.get(e.date) ?? []), e]);
    return map;
  }, [state.entries]);

  const monthKey = `${cursor.y}-${pad(cursor.m + 1)}`;
  const cells = useMemo(() => buildCells(cursor.y, cursor.m), [cursor.y, cursor.m]);
  const weeks: Cell[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));

  const monthTrades = a.trades.filter((t) => t.date.startsWith(monthKey));
  const monthPnl = monthTrades.reduce((s, t) => s + t.profit, 0);
  const monthWins = monthTrades.filter((t) => t.isWin).length;
  const monthWinRate = monthTrades.length ? (monthWins / monthTrades.length) * 100 : 0;

  const inMonthDayPnl = cells
    .filter((c) => c.inMonth)
    .map((c) => ({ date: c.date, pnl: (byDate.get(c.date) ?? []).reduce((s, t) => s + t.profit, 0), n: (byDate.get(c.date) ?? []).length }))
    .filter((d) => d.n > 0);
  const activeDays = inMonthDayPnl.length;
  const avgPerDay = activeDays ? monthPnl / activeDays : 0;
  const bestDay = inMonthDayPnl.length ? [...inMonthDayPnl].sort((x, y) => y.pnl - x.pnl)[0] : null;
  const maxAbs = Math.max(1, ...inMonthDayPnl.map((d) => Math.abs(d.pnl)));

  const exportWeeks: CalendarExportCell[][] = useMemo(
    () =>
      weeks.map((week) =>
        week.map((cell) => {
          const ts = byDate.get(cell.date) ?? [];
          const pnl = ts.reduce((s, t) => s + t.profit, 0);
          const winRate = ts.length ? (ts.filter((t) => t.isWin).length / ts.length) * 100 : 0;
          return {
            date: cell.date,
            day: cell.day,
            inMonth: cell.inMonth,
            isToday: cell.date === todayStr,
            isBest: !!bestDay && cell.date === bestDay.date && cell.inMonth,
            hasNote: (notesByDate.get(cell.date) ?? []).length > 0,
            hasRuleBreak: ts.some((t) => t.rulesFollowed === false),
            pnl,
            count: ts.length,
            winRate,
          };
        }),
      ),
    [weeks, byDate, notesByDate, bestDay, todayStr],
  );

  const selectedTrades = selected ? (byDate.get(selected) ?? []) : [];
  const selectedNotes = selected ? (notesByDate.get(selected) ?? []) : [];
  const selectedPnl = selectedTrades.reduce((s, t) => s + t.profit, 0);
  const selectedNetPips = selectedTrades.reduce((s, t) => s + t.pips, 0);
  const selectedWinRate = selectedTrades.length
    ? (selectedTrades.filter((t) => t.isWin).length / selectedTrades.length) * 100
    : 0;

  const shift = (n: number) =>
    setCursor(({ y, m }) => {
      const d = new Date(Date.UTC(y, m + n, 1));
      return { y: d.getUTCFullYear(), m: d.getUTCMonth() };
    });

  const goToday = () => {
    const d = new Date();
    setCursor({ y: d.getFullYear(), m: d.getMonth() });
  };

  const monthLabel = new Date(Date.UTC(cursor.y, cursor.m, 1))
    .toLocaleString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

  const selectedLabel = selected
    ? new Date(`${selected}T00:00:00Z`).toLocaleDateString("en-US", {
        weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "UTC",
      })
    : "";

  return (
    <AppShell
      title={isPrimary ? "Performance calendar" : `Performance calendar · ${active.name}`}
      subtitle={isPrimary ? undefined : `${active.broker} · ${money(active.accountSize, active.currency)} account`}
      actions={
        <div className="flex items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setExportOpen(true)}
            aria-label="Download monthly report"
            title="Download monthly report"
            className="h-9 w-9 p-0 sm:w-auto sm:px-3"
          >
            <Download className="h-4 w-4" />
            <span className="hidden sm:inline">Download</span>
          </Button>
          <Button variant="outline" size="sm" onClick={goToday} className="hidden sm:inline-flex">
            Today
          </Button>
          <div className="flex items-center overflow-hidden rounded-xl border border-border/70 bg-surface-2/50">
            <button
              onClick={() => shift(-1)}
              aria-label="Previous month"
              className="grid h-9 w-9 place-items-center text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="w-[150px] select-none text-center font-display text-sm font-semibold">
              {monthLabel}
            </span>
            <button
              onClick={() => shift(1)}
              aria-label="Next month"
              className="grid h-9 w-9 place-items-center text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      }
    >
      {!hydrated ? (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2.5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-9 w-28 rounded-lg" />
            ))}
          </div>
          <div className="panel p-3 sm:p-4">
            <Skeleton className="h-[540px] w-full" />
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Month summary strip */}
          <div className="flex flex-wrap gap-2.5">
            <StatChip label="Net P&L" value={monthTrades.length ? signed(monthPnl) : "—"} tone={monthTrades.length ? (monthPnl >= 0 ? "profit" : "loss") : "neutral"} />
            <StatChip label="Win rate" value={monthTrades.length ? pct(monthWinRate, 0) : "—"} />
            <StatChip label="Active days" value={String(activeDays)} />
            <StatChip label="Avg / day" value={activeDays ? signed(avgPerDay) : "—"} tone={activeDays ? (avgPerDay >= 0 ? "profit" : "loss") : "neutral"} />
            <StatChip label="Best day" value={bestDay ? signed(bestDay.pnl) : "—"} tone={bestDay ? "profit" : "neutral"} />
          </div>

          {/* Calendar grid */}
          <div className="panel overflow-x-auto p-3 sm:p-4">
            <div className="min-w-[760px]">
              <div className="grid grid-cols-[repeat(7,1fr)_112px] gap-2 px-1 pb-2 text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
                {DOW.map((d) => <div key={d}>{d}</div>)}
                <div className="text-right">Week</div>
              </div>
              <div className="space-y-2">
                {weeks.map((week, wi) => {
                  const weekPnl = week.reduce((s, c) => s + (byDate.get(c.date) ?? []).reduce((x, t) => x + t.profit, 0), 0);
                  const weekCount = week.reduce((s, c) => s + (byDate.get(c.date) ?? []).length, 0);
                  return (
                    <div key={wi} className="grid grid-cols-[repeat(7,1fr)_112px] gap-2">
                      {week.map((cell) => {
                        const ts = byDate.get(cell.date) ?? [];
                        const pnl = ts.reduce((s, t) => s + t.profit, 0);
                        const winRate = ts.length ? (ts.filter((t) => t.isWin).length / ts.length) * 100 : 0;
                        const isToday = cell.date === todayStr;
                        const isBest = !!bestDay && cell.date === bestDay.date && cell.inMonth;
                        const isHot = ts.length >= 2 && ts.every((t) => t.isWin);
                        const hasRuleBreak = ts.some((t) => t.rulesFollowed === false);
                        const hasNote = (notesByDate.get(cell.date) ?? []).length > 0;
                        const intensity = ts.length ? Math.min(1, 0.18 + (Math.abs(pnl) / maxAbs) * 0.72) : 0;
                        const active = ts.length > 0 && cell.inMonth;

                        const cellBody = (
                          <button
                            onClick={() => active && setSelected(cell.date)}
                            disabled={!active}
                            className={cn(
                              "group relative flex min-h-[104px] w-full flex-col overflow-hidden rounded-xl border p-2.5 text-left transition-all duration-200",
                              cell.inMonth ? "border-border/60" : "border-border/25",
                              active
                                ? "cursor-pointer hover:-translate-y-0.5 hover:shadow-glow"
                                : "cursor-default",
                              !cell.inMonth && "opacity-35",
                              cell.inMonth && !ts.length && "opacity-70",
                              isToday && "ring-1 ring-primary/70 ring-offset-1 ring-offset-background",
                            )}
                            style={
                              ts.length && cell.inMonth
                                ? {
                                    background: `color-mix(in oklab, var(--color-${pnl >= 0 ? "profit" : "loss"}) ${intensity * 24}%, var(--color-surface-2) ${100 - intensity * 24}%)`,
                                    borderColor: `color-mix(in oklab, var(--color-${pnl >= 0 ? "profit" : "loss"}) ${20 + intensity * 45}%, var(--color-border))`,
                                  }
                                : undefined
                            }
                          >
                            <div className="flex items-start justify-between">
                              <span className={cn("num text-[12px]", cell.inMonth ? "text-muted-foreground" : "text-muted-foreground/60")}>
                                {cell.day}
                              </span>
                              <div className="flex items-center gap-1">
                                {hasNote && <NotebookPen className="h-3 w-3 text-primary/70" strokeWidth={2.4} />}
                                {isBest && <Crown className="h-3.5 w-3.5 text-primary" strokeWidth={2.4} />}
                                {isHot && !isBest && <Flame className="h-3.5 w-3.5 text-primary/80" strokeWidth={2.4} />}
                                {hasRuleBreak && <AlertTriangle className="h-3 w-3 text-loss/80" strokeWidth={2.4} />}
                              </div>
                            </div>

                            {ts.length > 0 ? (
                              <div className="mt-auto space-y-1.5">
                                <p className={cn("num text-[13px] font-bold leading-none", pnl >= 0 ? "text-profit" : "text-loss")}>
                                  {signed(pnl)}
                                </p>
                                <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                                  <span>{ts.length} {ts.length === 1 ? "trade" : "trades"}</span>
                                  <span
                                    className={cn("num font-semibold", winRate >= 50 ? "text-profit" : "text-loss")}
                                  >
                                    {pct(winRate, 0)} WR
                                  </span>
                                </div>
                              </div>
                            ) : (
                              isToday && cell.inMonth && (
                                <span className="mt-auto text-[10px] font-medium uppercase tracking-[0.1em] text-primary/70">Today</span>
                              )
                            )}
                          </button>
                        );

                        if (!active) return <div key={cell.date}>{cellBody}</div>;

                        return (
                          <Tooltip key={cell.date} delayDuration={250}>
                            <TooltipTrigger asChild>{cellBody}</TooltipTrigger>
                            <TooltipContent side="top" className="text-xs">
                              <p className="font-semibold">{signed(pnl)} · {ts.length} {ts.length === 1 ? "trade" : "trades"}</p>
                              <p className="opacity-80">{pct(winRate, 0)} win rate</p>
                            </TooltipContent>
                          </Tooltip>
                        );
                      })}
                      <div className="flex min-h-[104px] flex-col justify-center rounded-xl border border-border/60 bg-surface-2/40 px-3">
                        <p className="text-[10px] uppercase tracking-[0.1em] text-muted-foreground">Total</p>
                        <p className={cn("num text-sm font-semibold", weekPnl >= 0 ? "text-profit" : "text-loss")}>
                          {weekCount ? signed(weekPnl) : "—"}
                        </p>
                        <p className="text-[10px] text-muted-foreground">{weekCount} trades</p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Legend */}
              <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border/50 pt-3 text-[11px] text-muted-foreground">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] uppercase tracking-[0.1em]">Loss</span>
                  <span
                    className="h-2 w-16 rounded-full"
                    style={{
                      background:
                        "linear-gradient(90deg, color-mix(in oklab, var(--color-loss) 65%, transparent), transparent 50%, color-mix(in oklab, var(--color-profit) 65%, transparent))",
                    }}
                  />
                  <span className="text-[10px] uppercase tracking-[0.1em]">Profit</span>
                </div>
                <div className="flex items-center gap-1.5"><Crown className="h-3 w-3 text-primary" /> Best day</div>
                <div className="flex items-center gap-1.5"><Flame className="h-3 w-3 text-primary/80" /> Hot streak</div>
                <div className="flex items-center gap-1.5"><AlertTriangle className="h-3 w-3 text-loss/80" /> Rule broken</div>
                <div className="flex items-center gap-1.5"><NotebookPen className="h-3 w-3 text-primary/70" /> Has note</div>
              </div>
            </div>
          </div>
        </div>
      )}

      <ExportDialog
        open={exportOpen}
        onOpenChange={setExportOpen}
        defaultMonth={monthKey}
        calendarImage={{
          monthLabel,
          monthPnl,
          tradeCount: monthTrades.length,
          weeks: exportWeeks,
          maxAbs,
        }}
      />

      <Sheet open={!!selected} onOpenChange={(v) => !v && setSelected(null)}>
        <SheetContent side="right" className="flex w-full flex-col gap-0 overflow-y-auto p-0 sm:max-w-lg">
          <div className="border-b border-border/70 bg-gradient-to-br from-surface-2/80 to-surface/60 px-6 py-5">
            <SheetDescription className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
              Daily report
            </SheetDescription>
            <SheetTitle className="font-display text-xl font-bold">{selectedLabel}</SheetTitle>
            <div className="mt-4 grid grid-cols-2 overflow-hidden rounded-xl border border-border/60">
              <div className="border-b border-r border-border/60 p-3.5">
                <p className="text-[10px] font-medium uppercase tracking-[0.13em] text-muted-foreground">Trades</p>
                <p className="num mt-1 text-xl font-bold">{selectedTrades.length}</p>
              </div>
              <div className="border-b border-border/60 p-3.5">
                <p className="text-[10px] font-medium uppercase tracking-[0.13em] text-muted-foreground">Win rate</p>
                <p className={cn("num mt-1 text-xl font-bold", selectedTrades.length ? (selectedWinRate >= 50 ? "text-profit" : "text-loss") : "text-foreground")}>
                  {selectedTrades.length ? pct(selectedWinRate, 0) : "—"}
                </p>
              </div>
              <div className="border-r border-border/60 p-3.5">
                <p className="text-[10px] font-medium uppercase tracking-[0.13em] text-muted-foreground">Net P&L</p>
                <p className={cn("num mt-1 text-xl font-bold", selectedTrades.length ? (selectedPnl >= 0 ? "text-profit" : "text-loss") : "text-foreground")}>
                  {selectedTrades.length ? signed(selectedPnl) : "—"}
                </p>
              </div>
              <div className="p-3.5">
                <p className="text-[10px] font-medium uppercase tracking-[0.13em] text-muted-foreground">Net pips</p>
                <p className={cn("num mt-1 text-xl font-bold", selectedTrades.length ? (selectedNetPips >= 0 ? "text-profit" : "text-loss") : "text-foreground")}>
                  {selectedTrades.length ? `${selectedNetPips >= 0 ? "+" : ""}${selectedNetPips.toFixed(1)}` : "—"}
                </p>
              </div>
            </div>
          </div>

          <div className="flex-1 space-y-5 px-6 py-5">
            {selectedNotes.length > 0 && (
              <div className="space-y-2">
                <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
                  <BookOpen className="h-3.5 w-3.5" /> Journal notes
                </p>
                {selectedNotes.map((n) => (
                  <div key={n.id} className="rounded-xl border border-border/70 bg-surface-2/40 p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold">{n.title}</p>
                      <Badge variant="outline" className="shrink-0 text-[10px]">Mood {n.mood}/5</Badge>
                    </div>
                    {n.body && <p className="mt-1.5 text-xs text-muted-foreground">{n.body}</p>}
                    {n.lessons && (
                      <p className="mt-2 rounded-lg bg-accent/40 px-2.5 py-1.5 text-xs text-foreground/90">
                        <span className="font-medium">Lesson:</span> {n.lessons}
                      </p>
                    )}
                    {n.tags.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {n.tags.map((t) => (
                          <Badge key={t} variant="secondary" className="text-[10px]">{t}</Badge>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-2">
              <p className="flex items-center justify-between text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  {selectedPnl >= 0 ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
                  Trades
                </span>
                <span>{selectedTrades.length}</span>
              </p>

              {selectedTrades.length === 0 ? (
                <EmptyState icon={CalendarX} title="No trades logged on this date" compact />
              ) : (
                selectedTrades.map((t) => {
                  const emotion = EMOTIONS.find((e) => e.id === t.emotion);
                  return (
                    <div key={t.id} className="rounded-xl border border-border/70 bg-surface-2/40 p-3.5 transition-colors hover:border-border">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          variant="outline"
                          className={cn(
                            "text-[10px] font-bold uppercase tracking-wide",
                            t.direction === "buy" ? "border-profit/40 bg-profit/10 text-profit" : "border-loss/40 bg-loss/10 text-loss",
                          )}
                        >
                          {t.direction}
                        </Badge>
                        <p className="text-sm font-semibold leading-tight">{t.symbol}</p>
                        <Badge variant="secondary" className="text-[10px]">{t.session}</Badge>
                      </div>

                      <p className="num mt-2.5 text-[11px] text-muted-foreground">
                        {fmtUTC(t.openTime)} UTC <span className="text-muted-foreground/50">→</span> {fmtUTC(t.closeTime)} UTC
                      </p>

                      <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2.5 border-t border-border/50 pt-3">
                        <div>
                          <p className="text-[10px] uppercase tracking-[0.1em] text-muted-foreground">Pips</p>
                          <p className={cn("num text-sm font-semibold", t.pips >= 0 ? "text-profit" : "text-loss")}>
                            {t.pips >= 0 ? "+" : ""}{t.pips.toFixed(1)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] uppercase tracking-[0.1em] text-muted-foreground">P&amp;L</p>
                          <p className={cn("num text-sm font-semibold", t.isWin ? "text-profit" : "text-loss")}>{signed(t.profit)}</p>
                        </div>
                        <div>
                          <p className="text-[10px] uppercase tracking-[0.1em] text-muted-foreground">Hold time</p>
                          <p className="num text-sm font-semibold">{duration(t.holdingMinutes)}</p>
                        </div>
                        <div>
                          <p className="text-[10px] uppercase tracking-[0.1em] text-muted-foreground">R-multiple</p>
                          <p className="num text-sm font-semibold">{t.rMultiple !== null ? `${t.rMultiple.toFixed(2)}R` : "—"}</p>
                        </div>
                      </div>

                      {(emotion || t.rulesFollowed !== undefined || t.rating || t.strategy) && (
                        <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-border/50 pt-3">
                          {t.strategy && (
                            <Badge variant="secondary" className="text-[10px]">{t.strategy}</Badge>
                          )}
                          {emotion && (
                            <Badge
                              variant="outline"
                              className={cn(
                                "text-[10px]",
                                emotion.tone === "good" && "border-profit/40 text-profit",
                                emotion.tone === "bad" && "border-loss/40 text-loss",
                              )}
                            >
                              {emotion.label}
                            </Badge>
                          )}
                          {t.rulesFollowed === false && (
                            <Badge variant="outline" className="border-loss/40 text-[10px] text-loss">
                              Rule broken
                            </Badge>
                          )}
                          {!!t.rating && (
                            <span className="flex items-center gap-0.5">
                              {Array.from({ length: 5 }, (_, i) => (
                                <Star
                                  key={i}
                                  className={cn("h-3 w-3", i < t.rating! ? "fill-primary text-primary" : "text-border")}
                                />
                              ))}
                            </span>
                          )}
                        </div>
                      )}

                      {t.notes && <p className="mt-2.5 text-xs text-muted-foreground">{t.notes}</p>}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </AppShell>
  );
}
