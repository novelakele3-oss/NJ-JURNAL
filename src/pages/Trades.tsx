import { useMemo, useState } from "react";
import { Download, Filter, Pencil, Plus, Search, SearchX, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { TradeDialog } from "@/components/TradeDialog";
import { TradeDetail } from "@/components/TradeDetail";
import { ImportDialog } from "@/components/ImportDialog";
import { ExportDialog } from "@/components/ExportDialog";
import { EmptyState } from "@/components/EmptyState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { analyze, duration, money, signed } from "@/lib/analytics";
import { type DerivedTrade, type Trade } from "@/lib/trade";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { usePageTitle } from "@/hooks/use-page-title";

export function TradesPage() {
  usePageTitle("Trade Log");
  const { state, hydrated, removeTrade } = useStore();
  const [q, setQ] = useState("");
  const [outcome, setOutcome] = useState("all");
  const [session, setSession] = useState("all");
  const [editing, setEditing] = useState<Trade | null>(null);
  const [dialog, setDialog] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [detail, setDetail] = useState<DerivedTrade | null>(null);

  const a = useMemo(() => analyze(state.trades, state.profile.accountSize), [state.trades, state.profile.accountSize]);

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return [...a.trades]
      .reverse()
      .filter((t) => {
        if (outcome === "win" && !t.isWin) return false;
        if (outcome === "loss" && t.isWin) return false;
        if (session !== "all" && t.session !== session) return false;
        if (!term) return true;
        return [t.symbol, t.strategy, t.notes, ...t.tags].join(" ").toLowerCase().includes(term);
      });
  }, [a.trades, q, outcome, session]);


  return (
    <AppShell
      title="Trade log"
      actions={
        <>
          <Button variant="outline" size="sm" onClick={() => setExportOpen(true)}>
            <Download className="h-4 w-4" /> Export
          </Button>
          <Button variant="outline" size="sm" onClick={() => setImportOpen(true)}>
            <Upload className="h-4 w-4" /> Import
          </Button>
          <Button size="sm" onClick={() => { setEditing(null); setDialog(true); }}>
            <Plus className="h-4 w-4" /> Log trade
          </Button>
        </>
      }
    >
      <div className="panel mb-4 flex flex-wrap items-center gap-3 p-3">
        <div className="relative min-w-[200px] flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search symbol, strategy, tag or note…" className="pl-9" />
        </div>
        <Select value={outcome} onValueChange={setOutcome}>
          <SelectTrigger className="w-[140px]"><Filter className="h-3.5 w-3.5" /><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All outcomes</SelectItem>
            <SelectItem value="win">Winners</SelectItem>
            <SelectItem value="loss">Losers</SelectItem>
          </SelectContent>
        </Select>
        <Select value={session} onValueChange={setSession}>
          <SelectTrigger className="w-[170px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All sessions</SelectItem>
            <SelectItem value="Asian">Asian</SelectItem>
            <SelectItem value="London">London</SelectItem>
            <SelectItem value="London / New York">London / New York</SelectItem>
            <SelectItem value="New York">New York</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {!hydrated ? (
        <div className="panel space-y-3 overflow-hidden p-4">
          {Array.from({ length: 7 }).map((_, i) => (
            <Skeleton key={i} className="h-9 w-full" />
          ))}
        </div>
      ) : (
        <div className="panel overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-sm">
              <thead>
                <tr className="border-b border-border/70 text-left text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Symbol</th>
                  <th className="px-4 py-3 font-medium">Side</th>
                  <th className="px-4 py-3 text-right font-medium">Lots</th>
                  <th className="px-4 py-3 text-right font-medium">Pips</th>
                  <th className="px-4 py-3 text-right font-medium">R</th>
                  <th className="px-4 py-3 font-medium">Session</th>
                  <th className="px-4 py-3 font-medium">Hold</th>
                  <th className="px-4 py-3 text-right font-medium">P&L</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="stagger-in">
                {rows.map((t) => (
                  <tr
                    key={t.id}
                    onClick={() => setDetail(t)}
                    className="cursor-pointer border-b border-border/50 transition-colors duration-150 hover:bg-accent/40 active:bg-accent/60"
                  >
                    <td className="px-4 py-3 text-muted-foreground">{t.date}</td>
                    <td className="px-4 py-3 font-medium">{t.symbol}</td>
                    <td className="px-4 py-3">
                      <span className={cn("rounded-md px-2 py-0.5 text-[11px] font-semibold uppercase", t.direction === "buy" ? "bg-profit/15 text-profit" : "bg-loss/15 text-loss")}>
                        {t.direction}
                      </span>
                    </td>
                    <td className="num px-4 py-3 text-right">{t.lots.toFixed(2)}</td>
                    <td className={cn("num px-4 py-3 text-right", t.pips >= 0 ? "text-profit" : "text-loss")}>{t.pips.toFixed(1)}</td>
                    <td className="num px-4 py-3 text-right">{t.rMultiple === null ? "—" : `${t.rMultiple.toFixed(2)}R`}</td>
                    <td className="px-4 py-3 text-muted-foreground">{t.session}</td>
                    <td className="px-4 py-3 text-muted-foreground">{duration(t.holdingMinutes)}</td>
                    <td className={cn("num px-4 py-3 text-right font-semibold", t.isWin ? "text-profit" : "text-loss")}>{signed(t.profit)}</td>
                    <td className="px-2 py-3">
                      <div className="flex justify-end gap-1">
                        <button
                          className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
                          onClick={(e) => { e.stopPropagation(); setEditing(t); setDialog(true); }}
                          aria-label="Edit trade"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          className="rounded-md p-1.5 text-muted-foreground hover:bg-loss/15 hover:text-loss"
                          onClick={(e) => { e.stopPropagation(); removeTrade(t.id); toast.success("Trade removed"); }}
                          aria-label="Delete trade"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rows.length === 0 && (
            <EmptyState
              icon={SearchX}
              title="No trades match these filters"
              description={`Total book P&L across every trade is ${money(a.totalProfit)}.`}
              className="border-none bg-transparent"
            />
          )}
        </div>
      )}

      <TradeDetail
        trade={detail}
        open={!!detail}
        onOpenChange={(v) => !v && setDetail(null)}
        onEdit={(t) => { setDetail(null); setEditing(t); setDialog(true); }}
        onDelete={(t) => { removeTrade(t.id); toast.success("Trade removed"); }}
      />
      <TradeDialog open={dialog} onOpenChange={setDialog} trade={editing} />
      <ImportDialog open={importOpen} onOpenChange={setImportOpen} />
      <ExportDialog open={exportOpen} onOpenChange={setExportOpen} />
    </AppShell>
  );
}
