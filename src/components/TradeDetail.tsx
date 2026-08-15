import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Circle,
  Gauge,
  ImageOff,
  Pencil,
  Scale,
  Shield,
  ShieldAlert,
  Sparkles,
  Star,
  Target,
  Timer,
  Trash2,
  TrendingDown,
  TrendingUp,
  XCircle,
} from "lucide-react";
import { useState } from "react";
import {
  Dialog, DialogContent, DialogDescription, DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { duration, money, signed } from "@/lib/analytics";
import type { DerivedTrade } from "@/lib/trade";
import { gradeLabel, reviewTrade } from "@/lib/trade-review";
import { cn } from "@/lib/utils";

const GRADE_TONE: Record<string, string> = {
  A: "text-profit border-profit/40 bg-profit/10",
  B: "text-profit border-profit/40 bg-profit/10",
  C: "text-primary border-primary/40 bg-primary/10",
  D: "text-loss border-loss/40 bg-loss/10",
  F: "text-loss border-loss/40 bg-loss/10",
};

function fmtPrice(n?: number) {
  if (n === undefined || n === null) return "—";
  return n.toFixed(n < 100 ? 5 : 2).replace(/0+$/, "").replace(/\.$/, "");
}

function fmtTime(iso: string) {
  return new Date(iso).toUTCString().slice(0, 22);
}

/** Horizontal price map showing SL / Entry / Exit / TP relative to one another. */
function PriceMap({ t }: { t: DerivedTrade }) {
  const vals = [t.openPrice, t.closePrice, t.sl, t.tp].filter(
    (v): v is number => typeof v === "number" && isFinite(v) && v !== 0,
  );
  if (vals.length < 2) return null;

  const lo = Math.min(...vals);
  const hi = Math.max(...vals);
  const span = hi - lo || 1;
  const pad = span * 0.08;
  const scaledLo = lo - pad;
  const scaledSpan = span + pad * 2;
  const pos = (v: number) => ((v - scaledLo) / scaledSpan) * 100;

  const entryPos = pos(t.openPrice);
  const exitPos = pos(t.closePrice);
  const slPos = t.sl ? pos(t.sl) : null;
  const tpPos = t.tp ? pos(t.tp) : null;

  return (
    <div className="pt-8 pb-9">
      <div className="relative h-1.5 rounded-full bg-border/60">
        {slPos !== null && (
          <div
            className="absolute top-0 h-1.5 rounded-full bg-loss/35"
            style={{
              left: `${Math.min(slPos, entryPos)}%`,
              width: `${Math.abs(entryPos - slPos)}%`,
            }}
          />
        )}
        {tpPos !== null && (
          <div
            className="absolute top-0 h-1.5 rounded-full bg-profit/35"
            style={{
              left: `${Math.min(tpPos, entryPos)}%`,
              width: `${Math.abs(tpPos - entryPos)}%`,
            }}
          />
        )}

        {slPos !== null && <Marker pos={slPos} label="SL" value={fmtPrice(t.sl)} color="loss" />}
        {tpPos !== null && <Marker pos={tpPos} label="TP" value={fmtPrice(t.tp)} color="profit" />}
        <Marker pos={entryPos} label="Entry" value={fmtPrice(t.openPrice)} color="primary" emphasize />
        <Marker
          pos={exitPos}
          label="Exit"
          value={fmtPrice(t.closePrice)}
          color={t.isWin ? "profit" : "loss"}
          emphasize
          below
        />
      </div>
    </div>
  );
}

function Marker({
  pos,
  label,
  value,
  color,
  emphasize,
  below,
}: {
  pos: number;
  label: string;
  value: string;
  color: "profit" | "loss" | "primary";
  emphasize?: boolean;
  below?: boolean;
}) {
  const dot =
    color === "profit" ? "bg-profit" : color === "loss" ? "bg-loss" : "bg-primary";
  const text =
    color === "profit" ? "text-profit" : color === "loss" ? "text-loss" : "text-primary";
  return (
    <div
      className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
      style={{ left: `${Math.max(0, Math.min(100, pos))}%` }}
    >
      <div
        className={cn(
          "rounded-full ring-4 ring-background",
          dot,
          emphasize ? "h-3 w-3" : "h-2.5 w-2.5",
        )}
      />
      <div
        className={cn(
          "absolute left-1/2 w-max -translate-x-1/2 text-center",
          below ? "top-4" : "bottom-4",
        )}
      >
        <p className={cn("text-[10px] font-semibold uppercase tracking-[0.1em]", text)}>{label}</p>
        <p className="num text-[11px] text-muted-foreground">{value}</p>
      </div>
    </div>
  );
}

function Metric({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: typeof Target;
  label: string;
  value: string;
  tone?: "profit" | "loss";
}) {
  return (
    <div className="rounded-xl border border-border/60 bg-surface-2/40 px-3 py-3">
      <div className="flex items-center gap-1.5 text-muted-foreground">
        <Icon className="h-3.5 w-3.5" />
        <p className="text-[10px] font-medium uppercase tracking-[0.12em]">{label}</p>
      </div>
      <p
        className={cn(
          "num mt-1.5 text-sm font-semibold",
          tone === "profit" && "text-profit",
          tone === "loss" && "text-loss",
        )}
      >
        {value}
      </p>
    </div>
  );
}

export function TradeDetail({
  trade,
  open,
  onOpenChange,
  onEdit,
  onDelete,
}: {
  trade: DerivedTrade | null;
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onEdit: (t: DerivedTrade) => void;
  onDelete: (t: DerivedTrade) => void;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!trade) return null;
  const t = trade;
  const review = reviewTrade(t);
  const Dir = t.direction === "buy" ? TrendingUp : TrendingDown;

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) setConfirmDelete(false);
        onOpenChange(v);
      }}
    >
      <DialogContent className="max-h-[92vh] max-w-3xl gap-0 overflow-y-auto p-0">
        <DialogTitle className="sr-only">
          {t.symbol} trade detail — {t.direction} · {t.date}
        </DialogTitle>
        <DialogDescription className="sr-only">
          Full breakdown of entry, exit, risk, reward and an automated review of this trade.
        </DialogDescription>

        {/* Header */}
        <div className="relative overflow-hidden border-b border-border/60 p-6 pr-12" style={{ background: "var(--gradient-surface)" }}>
          <span className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-primary/10 blur-3xl" />
          <div className="relative flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-display text-xl font-semibold">{t.symbol}</span>
                <span
                  className={cn(
                    "flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold uppercase",
                    t.direction === "buy" ? "bg-profit/15 text-profit" : "bg-loss/15 text-loss",
                  )}
                >
                  <Dir className="h-3 w-3" /> {t.direction}
                </span>
                <Badge
                  className={cn(
                    "border-transparent",
                    t.isWin ? "bg-profit/15 text-profit" : "bg-loss/15 text-loss",
                  )}
                >
                  {t.isWin ? "Win" : "Loss"}
                </Badge>
              </div>
              <p className="mt-1.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                <CalendarClock className="h-3.5 w-3.5" />
                {fmtTime(t.openTime)} UTC · {t.session} session · held {duration(t.holdingMinutes)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Net P&amp;L</p>
              <p className={cn("num text-3xl font-semibold", t.isWin ? "text-profit" : "text-loss")}>
                {signed(t.profit)}
              </p>
              <p className="num mt-0.5 text-xs text-muted-foreground">
                {t.rMultiple !== null ? `${t.rMultiple.toFixed(2)}R · ` : ""}
                {t.pips.toFixed(1)} pips
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-6 p-6">
          {/* Price map */}
          <section>
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Price action
            </p>
            <PriceMap t={t} />
          </section>

          {/* Metrics */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Metric icon={Scale} label="Lots" value={t.lots.toFixed(2)} />
            <Metric
              icon={Shield}
              label="Risk"
              value={t.riskAmount !== null ? money(t.riskAmount) : "—"}
            />
            <Metric
              icon={Target}
              label="Result"
              value={signed(t.profit)}
              tone={t.isWin ? "profit" : "loss"}
            />
            <Metric
              icon={Gauge}
              label="R multiple"
              value={t.rMultiple !== null ? `${t.rMultiple.toFixed(2)}R` : "—"}
              tone={t.rMultiple !== null ? (t.rMultiple >= 0 ? "profit" : "loss") : undefined}
            />
            <Metric icon={Timer} label="Hold time" value={duration(t.holdingMinutes)} />
            <Metric icon={ArrowUpRight} label="Entry" value={fmtPrice(t.openPrice)} />
            <Metric icon={ArrowDownRight} label="Exit" value={fmtPrice(t.closePrice)} />
            <Metric
              icon={ShieldAlert}
              label="Planned R:R"
              value={review.plannedR !== null ? `${review.plannedR.toFixed(1)}:1` : "—"}
            />
          </div>

          {/* Tags / context */}
          <div className="flex flex-wrap items-center gap-2">
            {t.strategy && <Badge variant="outline">{t.strategy}</Badge>}
            {t.emotion && <Badge variant="secondary" className="capitalize">{t.emotion}</Badge>}
            {t.tags.map((tag) => (
              <Badge key={tag} variant="outline">{tag}</Badge>
            ))}
            {t.rulesFollowed === true && (
              <Badge className="border-transparent bg-profit/15 text-profit">rules followed</Badge>
            )}
            {t.rulesFollowed === false && (
              <Badge className="border-transparent bg-loss/15 text-loss">rules broken</Badge>
            )}
            {t.rating !== undefined && (
              <span className="ml-auto flex gap-0.5">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star
                    key={i}
                    className={cn(
                      "h-3.5 w-3.5",
                      (t.rating ?? 0) > i ? "fill-primary text-primary" : "text-muted-foreground/40",
                    )}
                  />
                ))}
              </span>
            )}
          </div>

          {/* Notes */}
          {t.notes && (
            <section>
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Trade notes
              </p>
              <p className="whitespace-pre-wrap rounded-xl border border-border/60 bg-surface-2/40 px-4 py-3 text-sm text-muted-foreground">
                {t.notes}
              </p>
            </section>
          )}

          {/* Screenshot */}
          {t.screenshot && (
            <section>
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Chart screenshot
              </p>
              <a
                href={t.screenshot}
                target="_blank"
                rel="noreferrer"
                className="group block overflow-hidden rounded-xl border border-border/60"
              >
                <img
                  src={t.screenshot}
                  alt={`${t.symbol} chart screenshot`}
                  className="max-h-80 w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).style.display = "none";
                    e.currentTarget.parentElement?.classList.add("hidden");
                  }}
                />
              </a>
            </section>
          )}
          {!t.screenshot && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground/70">
              <ImageOff className="h-3.5 w-3.5" /> No chart screenshot attached
            </div>
          )}

          {/* Review box */}
          <section className="panel overflow-hidden">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border/60 p-5">
              <div className="flex items-center gap-3">
                <span
                  className={cn(
                    "grid h-12 w-12 shrink-0 place-items-center rounded-2xl border font-display text-xl font-bold",
                    GRADE_TONE[review.grade],
                  )}
                >
                  {review.grade}
                </span>
                <div>
                  <p className="flex items-center gap-1.5 font-display text-sm font-semibold">
                    <Sparkles className="h-3.5 w-3.5 text-primary" /> Trade review
                  </p>
                  <p className="text-xs text-muted-foreground">{gradeLabel(review.grade)} · score {review.score}/100</p>
                </div>
              </div>
              <p className="max-w-sm text-sm text-muted-foreground sm:text-right">{review.verdict}</p>
            </div>
            <div className="grid gap-4 p-5 sm:grid-cols-2">
              <div>
                <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.1em] text-profit">
                  <CheckCircle2 className="h-3.5 w-3.5" /> What went well
                </p>
                <ul className="space-y-2">
                  {review.strengths.map((s, i) => (
                    <li key={i} className="flex gap-2 text-sm text-muted-foreground">
                      <Circle className="mt-1.5 h-1.5 w-1.5 shrink-0 fill-profit text-profit" />
                      {s}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.1em] text-loss">
                  <XCircle className="h-3.5 w-3.5" /> What to improve
                </p>
                <ul className="space-y-2">
                  {review.improvements.map((s, i) => (
                    <li key={i} className="flex gap-2 text-sm text-muted-foreground">
                      <Circle className="mt-1.5 h-1.5 w-1.5 shrink-0 fill-loss text-loss" />
                      {s}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="flex flex-col-reverse gap-2 border-t border-border/60 p-4 sm:flex-row sm:justify-end">
          {confirmDelete ? (
            <div className="flex flex-1 items-center justify-between gap-2 rounded-lg border border-loss/40 bg-loss/10 px-3 py-2 sm:flex-none">
              <span className="text-xs text-loss">Delete this trade permanently?</span>
              <div className="flex gap-1.5">
                <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(false)}>Cancel</Button>
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => {
                    onDelete(t);
                    onOpenChange(false);
                  }}
                >
                  Delete
                </Button>
              </div>
            </div>
          ) : (
            <Button variant="ghost" onClick={() => setConfirmDelete(true)}>
              <Trash2 className="h-4 w-4" /> Delete
            </Button>
          )}
          <Button variant="outline" onClick={() => onEdit(t)}>
            <Pencil className="h-4 w-4" /> Edit trade
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
