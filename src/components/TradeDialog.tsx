import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { EMOTIONS, type Emotion, type Trade } from "@/lib/trade";
import { useStore } from "@/lib/store";
import { Star } from "lucide-react";

const TAG_OPTIONS = ["A+ setup", "B setup", "counter-trend", "scaled in", "early exit", "news", "backtested", "revenge"];

const emptyTrade = (): Trade => {
  const now = new Date();
  const iso = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  return {
    id: `t-${Date.now()}`,
    symbol: "XAUUSD",
    direction: "buy",
    lots: 0.5,
    openPrice: 0,
    closePrice: 0,
    openTime: iso(new Date(now.getTime() - 3600000)),
    closeTime: iso(now),
    profit: 0,
    tags: [],
    rating: 3,
    rulesFollowed: true,
  };
};

export function TradeDialog({
  open,
  onOpenChange,
  trade,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  trade?: Trade | null;
}) {
  const { upsertTrade, state } = useStore();
  const [draft, setDraft] = useState<Trade>(emptyTrade);

  useEffect(() => {
    if (!open) return;
    setDraft(
      trade
        ? { ...trade, openTime: trade.openTime.slice(0, 16), closeTime: trade.closeTime.slice(0, 16) }
        : emptyTrade(),
    );
  }, [open, trade]);

  const set = <K extends keyof Trade>(k: K, v: Trade[K]) => setDraft((d) => ({ ...d, [k]: v }));

  const save = () => {
    if (!draft.symbol.trim()) return toast.error("Symbol is required");
    if (!draft.openTime || !draft.closeTime) return toast.error("Open and close time are required");
    upsertTrade({
      ...draft,
      symbol: draft.symbol.toUpperCase().trim(),
      openTime: new Date(draft.openTime).toISOString(),
      closeTime: new Date(draft.closeTime).toISOString(),
      profit: Number(draft.profit) || 0,
      lots: Number(draft.lots) || 0,
    });
    toast.success(trade ? "Trade updated" : "Trade logged");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display">{trade ? "Edit trade" : "Log a trade"}</DialogTitle>
          <DialogDescription>
            Execution data drives the analytics — the journal fields drive the improvement.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Symbol</Label>
            <Input
              value={draft.symbol}
              list="pair-options"
              onChange={(e) => set("symbol", e.target.value.toUpperCase())}
            />
            <datalist id="pair-options">
              {state.profile.pairs.map((p) => (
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
                  onClick={() => set("direction", d)}
                  className={cn(
                    "flex-1 rounded-lg border border-border py-2 text-sm font-medium capitalize transition-colors",
                    draft.direction === d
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
          </div>

          <div className="space-y-1.5">
            <Label>Lots</Label>
            <Input type="number" step="0.01" value={draft.lots} onChange={(e) => set("lots", Number(e.target.value))} />
          </div>
          <div className="space-y-1.5">
            <Label>Net P&L</Label>
            <Input type="number" step="0.01" value={draft.profit} onChange={(e) => set("profit", Number(e.target.value))} />
          </div>

          <div className="space-y-1.5">
            <Label>Entry price</Label>
            <Input type="number" step="0.00001" value={draft.openPrice} onChange={(e) => set("openPrice", Number(e.target.value))} />
          </div>
          <div className="space-y-1.5">
            <Label>Exit price</Label>
            <Input type="number" step="0.00001" value={draft.closePrice} onChange={(e) => set("closePrice", Number(e.target.value))} />
          </div>
          <div className="space-y-1.5">
            <Label>Stop loss</Label>
            <Input type="number" step="0.00001" value={draft.sl ?? ""} onChange={(e) => set("sl", Number(e.target.value))} />
          </div>
          <div className="space-y-1.5">
            <Label>Take profit</Label>
            <Input type="number" step="0.00001" value={draft.tp ?? ""} onChange={(e) => set("tp", Number(e.target.value))} />
          </div>
          <div className="space-y-1.5">
            <Label>Max favorable excursion (MFE)</Label>
            <Input
              type="number"
              step="0.00001"
              placeholder="Furthest price moved in your favor"
              value={draft.mfe ?? ""}
              onChange={(e) => set("mfe", Number(e.target.value))}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Max adverse excursion (MAE)</Label>
            <Input
              type="number"
              step="0.00001"
              placeholder="Furthest price moved against you"
              value={draft.mae ?? ""}
              onChange={(e) => set("mae", Number(e.target.value))}
            />
          </div>

          <div className="space-y-1.5">
            <Label>Open time (UTC)</Label>
            <Input type="datetime-local" value={draft.openTime} onChange={(e) => set("openTime", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Close time (UTC)</Label>
            <Input type="datetime-local" value={draft.closeTime} onChange={(e) => set("closeTime", e.target.value)} />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <Label>Strategy / playbook</Label>
            <Input
              value={draft.strategy ?? ""}
              placeholder="e.g. London liquidity sweep"
              onChange={(e) => set("strategy", e.target.value)}
            />
          </div>

          <div className="space-y-2 sm:col-span-2">
            <Label>Tags</Label>
            <div className="flex flex-wrap gap-2">
              {TAG_OPTIONS.map((t) => {
                const on = draft.tags.includes(t);
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() =>
                      set("tags", on ? draft.tags.filter((x) => x !== t) : [...draft.tags, t])
                    }
                  >
                    <Badge variant={on ? "default" : "outline"} className="cursor-pointer">
                      {t}
                    </Badge>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2 sm:col-span-2">
            <Label>Emotional state at entry</Label>
            <div className="flex flex-wrap gap-2">
              {EMOTIONS.map((e) => (
                <button
                  key={e.id}
                  type="button"
                  onClick={() => set("emotion", e.id as Emotion)}
                  className={cn(
                    "rounded-full border border-border px-3 py-1.5 text-xs font-medium transition-colors",
                    draft.emotion === e.id
                      ? e.tone === "good"
                        ? "border-profit/50 bg-profit/15 text-profit"
                        : e.tone === "bad"
                          ? "border-loss/50 bg-loss/15 text-loss"
                          : "border-primary/50 bg-primary/15 text-primary"
                      : "text-muted-foreground hover:bg-accent",
                  )}
                >
                  {e.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label>Execution grade</Label>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" onClick={() => set("rating", n)} aria-label={`${n} stars`}>
                  <Star
                    className={cn(
                      "h-5 w-5 transition-colors",
                      (draft.rating ?? 0) >= n ? "fill-primary text-primary" : "text-muted-foreground",
                    )}
                  />
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-border px-3 py-2.5">
            <div>
              <p className="text-sm font-medium">Rules followed</p>
              <p className="text-xs text-muted-foreground">Counts toward discipline score</p>
            </div>
            <Switch checked={!!draft.rulesFollowed} onCheckedChange={(v) => set("rulesFollowed", v)} />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <Label>Trade notes</Label>
            <Textarea
              rows={4}
              value={draft.notes ?? ""}
              placeholder="What was the thesis? What did you see? What would you repeat or remove?"
              onChange={(e) => set("notes", e.target.value)}
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <Label>Chart screenshot URL</Label>
            <Input
              value={draft.screenshot ?? ""}
              placeholder="https://…"
              onChange={(e) => set("screenshot", e.target.value)}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={save}>{trade ? "Save changes" : "Log trade"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
