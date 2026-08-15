import { useEffect, useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import {
  Award, Check, ClipboardList, Download, FileSpreadsheet, FileText,
  Image as ImageIcon, Loader2, Lock, TrendingUp,
} from "lucide-react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { analyze, signed } from "@/lib/analytics";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import {
  exportMonthlyReportPdf, exportPerformanceSummaryPdf, exportTradeLogPdf, exportTradesCsv,
} from "@/lib/export";
import { downloadCalendarAsJpg, type CalendarExportCell } from "@/lib/chart-export";

type ExportId = "csv" | "tradeLog" | "monthly" | "summary" | "calendarImage";

type CalendarImageData = {
  monthLabel: string;
  monthPnl: number;
  tradeCount: number;
  weeks: CalendarExportCell[][];
  maxAbs: number;
};

function monthLabelFromKey(key: string) {
  const [y, m] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
}

export function ExportDialog({
  open,
  onOpenChange,
  defaultMonth,
  calendarImage,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  defaultMonth?: string;
  /** When provided (from the Calendar page), adds a "Calendar image" JPG export option. */
  calendarImage?: CalendarImageData;
}) {
  const { state } = useStore();
  const a = useMemo(() => analyze(state.trades, state.profile.accountSize), [state.trades, state.profile.accountSize]);

  const months = useMemo(() => {
    const set = new Set(a.trades.map((t) => t.date.slice(0, 7)));
    return [...set].sort().reverse();
  }, [a.trades]);

  const [month, setMonth] = useState(() => defaultMonth ?? months[0] ?? new Date().toISOString().slice(0, 7));

  useEffect(() => {
    if (open && defaultMonth) setMonth(defaultMonth);
  }, [open, defaultMonth]);
  const [busy, setBusy] = useState<ExportId | null>(null);
  const [done, setDone] = useState<ExportId | null>(null);

  const activeMonth = months.includes(month) ? month : (months[0] ?? month);

  const run = async (id: ExportId, label: string, fn: () => void | Promise<void>) => {
    if (busy) return;
    setBusy(id);
    try {
      // brief, deliberate pause so the "preparing" state reads as real work,
      // not a UI glitch — matches the weight of generating a financial document
      await new Promise((r) => setTimeout(r, 550));
      await fn();
      setDone(id);
      toast.success(`${label} ready`, { description: "Check your downloads folder." });
      setTimeout(() => setDone((d) => (d === id ? null : d)), 1800);
    } catch (err) {
      console.error(err);
      toast.error(`Couldn't generate ${label.toLowerCase()}`, { description: "Please try again." });
    } finally {
      setBusy(null);
    }
  };

  const monthTrades = a.trades.filter((t) => t.date.startsWith(activeMonth));
  const monthEntries = state.entries.filter((e) => e.date.startsWith(activeMonth));

  const options: {
    id: ExportId;
    icon: typeof FileSpreadsheet;
    title: string;
    format: string;
    description: string;
    disabled?: boolean;
    extra?: ReactNode;
    action: () => void | Promise<void>;
  }[] = [
    {
      id: "csv",
      icon: FileSpreadsheet,
      title: "Raw trade data",
      format: "CSV",
      description: "Every field for every trade — ideal for spreadsheets, prop-firm submissions, or your own analysis tools.",
      disabled: state.trades.length === 0,
      action: () => exportTradesCsv(state.trades),
    },
    {
      id: "tradeLog",
      icon: FileText,
      title: "Trade log",
      format: "PDF",
      description: "A formatted, paginated record of every trade — date, side, size, R-multiple, and P&L — ready to print or archive.",
      disabled: state.trades.length === 0,
      action: () => exportTradeLogPdf(a.trades, state.profile),
    },
    {
      id: "monthly",
      icon: ClipboardList,
      title: "Monthly report",
      format: "PDF",
      description: "A full breakdown for one month: daily performance, active days, and any journal notes attached to that period.",
      disabled: months.length === 0,
      extra: months.length > 0 ? (
        <Select value={activeMonth} onValueChange={setMonth}>
          <SelectTrigger className="mt-2.5 h-8 w-[180px] text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {months.map((m) => <SelectItem key={m} value={m} className="text-xs">{monthLabelFromKey(m)}</SelectItem>)}
          </SelectContent>
        </Select>
      ) : null,
      action: () => exportMonthlyReportPdf(monthTrades, monthEntries, state.profile, monthLabelFromKey(activeMonth)),
    },
    {
      id: "summary",
      icon: Award,
      title: "Performance summary",
      format: "PDF",
      description: "A one-page snapshot of your KPIs — win rate, profit factor, drawdown, Sharpe/Sortino, and streaks — for reviews or funding applications.",
      disabled: state.trades.length === 0,
      action: () => exportPerformanceSummaryPdf(a, state.profile),
    },
    ...(calendarImage
      ? [
          {
            id: "calendarImage" as ExportId,
            icon: ImageIcon,
            title: "Calendar image",
            format: "JPG",
            description: `A snapshot of the ${calendarImage.monthLabel} performance calendar as an image — great for sharing or your notes.`,
            disabled: calendarImage.tradeCount === 0,
            action: () =>
              downloadCalendarAsJpg({
                monthLabel: calendarImage.monthLabel,
                monthPnl: calendarImage.monthPnl,
                tradeCount: calendarImage.tradeCount,
                weeks: calendarImage.weeks,
                maxAbs: calendarImage.maxAbs,
                filename: `calendar-${calendarImage.monthLabel.replace(/\s+/g, "-").toLowerCase()}`,
              }),
          },
        ]
      : []),
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl gap-0 p-0">
        <DialogHeader className="space-y-1.5 border-b border-border/70 px-6 py-5">
          <div className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary/15 text-primary">
              <Download className="h-4 w-4" strokeWidth={2.3} />
            </span>
            <DialogTitle className="font-display text-lg font-bold">Export &amp; reports</DialogTitle>
          </div>
          <DialogDescription className="pl-10 text-xs">
            Download your trading data in a clean, professional format.
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-2 border-b border-border/60 bg-surface-2/40 px-6 py-2.5 text-[11px] text-muted-foreground">
          <Lock className="h-3.5 w-3.5 shrink-0 text-primary/70" strokeWidth={2.4} />
          Generated locally in your browser. Nothing is uploaded — files go straight to your device.
        </div>

        <div className="max-h-[64vh] space-y-2.5 overflow-y-auto px-6 py-5">
          {options.map((opt) => {
            const Icon = opt.icon;
            const isBusy = busy === opt.id;
            const isDone = done === opt.id;
            return (
              <div
                key={opt.id}
                className={cn(
                  "flex items-start gap-3.5 rounded-xl border border-border/60 bg-surface-2/40 p-4 transition-colors",
                  opt.disabled ? "opacity-50" : "hover:border-primary/40",
                )}
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-accent/60 text-muted-foreground">
                  <Icon className="h-4.5 w-4.5" strokeWidth={2.2} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold">{opt.title}</p>
                    <Badge variant="outline" className="text-[10px] font-semibold tracking-wide">{opt.format}</Badge>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{opt.description}</p>
                  {opt.extra}
                </div>
                <Button
                  size="sm"
                  variant={isDone ? "outline" : "outline"}
                  disabled={opt.disabled || isBusy}
                  onClick={() => run(opt.id, `${opt.title} (${opt.format})`, opt.action)}
                  className={cn("mt-0.5 w-[122px] shrink-0", isDone && "border-profit/50 text-profit")}
                >
                  {isBusy ? (
                    <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Preparing</>
                  ) : isDone ? (
                    <><Check className="h-3.5 w-3.5" /> Done</>
                  ) : (
                    <><Download className="h-3.5 w-3.5" /> Export</>
                  )}
                </Button>
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-border/70 px-6 py-3.5">
          <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <TrendingUp className="h-3.5 w-3.5" />
            {state.trades.length} trades · {signed(a.totalProfit)} all-time
          </p>
          <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>Close</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
