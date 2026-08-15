import { useMemo, useState } from "react";
import { BookOpen, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { SectionHead } from "@/components/SectionHead";
import { EmptyState } from "@/components/EmptyState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { analyze, money, pct, signed } from "@/lib/analytics";
import { useStore, type JournalEntry } from "@/lib/store";
import { cn } from "@/lib/utils";
import { usePageTitle } from "@/hooks/use-page-title";

const blank = (): JournalEntry => ({
  id: `j-${Date.now()}`,
  date: new Date().toISOString().slice(0, 10),
  title: "",
  body: "",
  mood: 3,
  lessons: "",
  tags: [],
});

export function JournalPage() {
  usePageTitle("Journal & Reviews");
  const { state, hydrated, upsertEntry, removeEntry, update } = useStore();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<JournalEntry>(blank);
  const [newRule, setNewRule] = useState("");

  const a = useMemo(() => analyze(state.trades, state.profile.accountSize), [state.trades, state.profile.accountSize]);

  const last7 = useMemo(() => {
    const cutoff = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
    const ts = a.trades.filter((t) => t.date >= cutoff);
    const wins = ts.filter((t) => t.isWin).length;
    return {
      count: ts.length,
      pnl: ts.reduce((s, t) => s + t.profit, 0),
      winRate: ts.length ? (wins / ts.length) * 100 : 0,
      broken: ts.filter((t) => t.rulesFollowed === false).length,
    };
  }, [a.trades]);

  const save = () => {
    if (!draft.title.trim()) return toast.error("Give the entry a title");
    upsertEntry(draft);
    toast.success("Journal entry saved");
    setOpen(false);
  };

  const entries = [...state.entries].sort((x, y) => y.date.localeCompare(x.date));

  return (
    <AppShell
      title="Journal & reviews"
      actions={
        <Button size="sm" onClick={() => { setDraft(blank()); setOpen(true); }}>
          <Plus className="h-4 w-4" /> New entry
        </Button>
      }
    >
      {!hydrated ? (
        <div className="grid gap-4 xl:grid-cols-3">
          <div className="space-y-4 xl:col-span-2">
            <div className="panel space-y-3 p-5">
              <Skeleton className="h-4 w-32" />
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-14 w-full" />)}
              </div>
            </div>
            <div className="panel space-y-3 p-5">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-16 w-full" />
            </div>
          </div>
          <div className="panel space-y-3 p-5">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
          </div>
        </div>
      ) : (
        <div className="grid gap-4 xl:grid-cols-3">
          <div className="space-y-4 xl:col-span-2">
            <div className="panel p-5">
              <SectionHead title="Last 7 days" hint="Auto-generated review snapshot" />
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Snap label="Trades" value={String(last7.count)} />
                <Snap label="Net P&L" value={signed(last7.pnl)} tone={last7.pnl >= 0 ? "profit" : "loss"} />
                <Snap label="Win rate" value={pct(last7.winRate, 0)} />
                <Snap label="Rules broken" value={String(last7.broken)} tone={last7.broken ? "loss" : "profit"} />
              </div>
            </div>

            {entries.length === 0 && (
              <EmptyState
                icon={BookOpen}
                title="No entries yet"
                description="Write a short review after each session — what you saw, what you did, and what you will do differently."
              />
            )}

            <div className="stagger-in space-y-4">
              {entries.map((e) => (
                <article key={e.id} className="lift panel p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">{e.date}</p>
                    <h3 className="mt-1 font-display text-lg font-semibold">{e.title}</h3>
                  </div>
                  <div className="flex gap-1">
                    <button className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
                      onClick={() => { setDraft(e); setOpen(true); }} aria-label="Edit entry">
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button className="rounded-md p-1.5 text-muted-foreground hover:bg-loss/15 hover:text-loss"
                      onClick={() => { removeEntry(e.id); toast.success("Entry deleted"); }} aria-label="Delete entry">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <p className="mt-3 whitespace-pre-wrap text-sm text-muted-foreground">{e.body}</p>
                {e.lessons && (
                  <p className="mt-3 rounded-xl border border-primary/25 bg-primary/8 px-3 py-2 text-sm">
                    <span className="font-medium text-primary">Lesson · </span>
                    {e.lessons}
                  </p>
                )}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Badge variant="outline">Mood {e.mood}/5</Badge>
                  {e.tags.map((t) => <Badge key={t} variant="secondary">{t}</Badge>)}
                </div>
              </article>
            ))}
            </div>
          </div>

          <div className="space-y-4">
            <div className="panel p-5">
              <SectionHead title="Trading rulebook" hint={`${state.rules.filter((r) => r.active).length} active`} />
              <div className="space-y-2">
                {state.rules.map((r) => (
                  <div key={r.id} className="flex items-start gap-3 rounded-xl border border-border/60 px-3 py-2.5">
                    <Checkbox
                      checked={r.active}
                      onCheckedChange={(v) =>
                        update({ rules: state.rules.map((x) => (x.id === r.id ? { ...x, active: !!v } : x)) })
                      }
                      className="mt-0.5"
                    />
                    <p className={cn("flex-1 text-sm", !r.active && "text-muted-foreground line-through")}>{r.text}</p>
                    <button
                      className="text-muted-foreground hover:text-loss"
                      onClick={() => update({ rules: state.rules.filter((x) => x.id !== r.id) })}
                      aria-label="Remove rule"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <form
                className="mt-3 flex gap-2"
                onSubmit={(ev) => {
                  ev.preventDefault();
                  if (!newRule.trim()) return;
                  update({ rules: [...state.rules, { id: `r-${Date.now()}`, text: newRule.trim(), active: true }] });
                  setNewRule("");
                }}
              >
                <Input value={newRule} onChange={(e) => setNewRule(e.target.value)} placeholder="Add a rule…" />
                <Button type="submit" variant="outline" size="icon"><Plus className="h-4 w-4" /></Button>
              </form>
            </div>

            <div className="panel p-5">
              <SectionHead title="Book stats" />
              <div className="space-y-2 text-sm">
                <Line k="All-time P&L" v={signed(a.totalProfit)} tone={a.totalProfit >= 0 ? "profit" : "loss"} />
                <Line k="Expectancy" v={money(a.expectancy)} />
                <Line k="Best day" v={signed(a.bestDay?.profit ?? 0)} tone="profit" />
                <Line k="Worst day" v={signed(a.worstDay?.profit ?? 0)} tone="loss" />
                <Line k="Entries written" v={String(state.entries.length)} />
              </div>
            </div>
          </div>
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-display">Journal entry</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Date</Label>
                <Input type="date" value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Mood (1-5)</Label>
                <Input type="number" min={1} max={5} value={draft.mood} onChange={(e) => setDraft({ ...draft, mood: Number(e.target.value) })} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Title</Label>
              <Input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="Session recap, weekly review…" />
            </div>
            <div className="space-y-1.5">
              <Label>Notes</Label>
              <Textarea rows={6} value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Key lesson</Label>
              <Input value={draft.lessons} onChange={(e) => setDraft({ ...draft, lessons: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Tags (comma separated)</Label>
              <Input
                value={draft.tags.join(", ")}
                onChange={(e) => setDraft({ ...draft, tags: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={save}>Save entry</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}

function Snap({ label, value, tone }: { label: string; value: string; tone?: "profit" | "loss" }) {
  return (
    <div className="rounded-xl border border-border/60 bg-surface-2/40 px-3 py-3">
      <p className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground">{label}</p>
      <p className={cn("num mt-1 text-lg font-semibold", tone === "profit" && "text-profit", tone === "loss" && "text-loss")}>{value}</p>
    </div>
  );
}

function Line({ k, v, tone }: { k: string; v: string; tone?: "profit" | "loss" }) {
  return (
    <div className="flex justify-between border-t border-border/60 pt-2">
      <span className="text-muted-foreground">{k}</span>
      <span className={cn("num font-medium", tone === "profit" && "text-profit", tone === "loss" && "text-loss")}>{v}</span>
    </div>
  );
}
