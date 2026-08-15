import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, ListPlus, Plus, Star, X } from "lucide-react";
import {
  Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/EmptyState";
import { assetClassOf, type AssetClass } from "@/lib/trade";
import { cn } from "@/lib/utils";

/** A curated starting catalog so the search has something to show before the user has typed anything. */
const CATALOG: string[] = [
  // Forex majors / minors
  "EURUSD", "GBPUSD", "USDJPY", "USDCHF", "AUDUSD", "USDCAD", "NZDUSD",
  "EURJPY", "GBPJPY", "EURGBP", "AUDJPY",
  // Metals & energy
  "XAUUSD", "XAGUSD", "WTI", "BRENT",
  // Indices
  "NAS100", "US30", "SPX500", "GER40", "UK100", "JP225",
  // Crypto
  "BTCUSD", "ETHUSD", "SOLUSD", "XRPUSD",
  // Large-cap equities
  "AAPL", "MSFT", "NVDA", "TSLA", "AMZN",
];

const ASSET_CLASS_ORDER: AssetClass[] = ["Forex", "Futures", "Crypto", "Stocks", "Options"];

function groupByAssetClass(symbols: string[]): { group: AssetClass; symbols: string[] }[] {
  const buckets = new Map<AssetClass, string[]>();
  for (const s of symbols) {
    const cls = assetClassOf(s);
    if (!buckets.has(cls)) buckets.set(cls, []);
    buckets.get(cls)!.push(s);
  }
  return ASSET_CLASS_ORDER.filter((g) => buckets.has(g)).map((group) => ({ group, symbols: buckets.get(group)! }));
}

/**
 * Premium instrument watchlist manager — search or type to add, dedupes automatically, and
 * reorders in place. Reads and writes `profile.pairs` directly; it's the same array that
 * powers the symbol suggestions on the Dashboard and in the trade log, so nothing here is a
 * separate list to keep in sync.
 */
export function WatchlistManager({
  value,
  onChange,
}: {
  value: string[];
  onChange: (next: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const normalized = (s: string) => s.trim().toUpperCase();
  const alreadyAdded = new Set(value.map(normalized));

  const suggestions = useMemo(
    () => CATALOG.filter((s) => !alreadyAdded.has(s)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [value],
  );
  const grouped = useMemo(() => groupByAssetClass(suggestions), [suggestions]);

  const canAddCustom = query.trim().length > 0 && !alreadyAdded.has(normalized(query)) && !suggestions.includes(normalized(query));

  const add = (symbol: string) => {
    const s = normalized(symbol);
    if (!s || alreadyAdded.has(s)) return; // duplicates are silently ignored — the entry is already there
    onChange([...value, s]);
    setQuery("");
    setOpen(false);
  };

  const remove = (symbol: string) => onChange(value.filter((s) => s !== symbol));

  const move = (index: number, dir: -1 | 1) => {
    const next = [...value];
    const target = index + dir;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          {value.length} instrument{value.length === 1 ? "" : "s"} · hover a chip to reorder — the first one is your
          top pick
        </p>
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button type="button" size="sm" variant="outline">
              <Plus className="h-3.5 w-3.5" /> Add instrument
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-72 p-0">
            <Command shouldFilter={!!query.trim()}>
              <CommandInput
                value={query}
                onValueChange={setQuery}
                placeholder="Search symbol…"
                onKeyDown={(e) => {
                  if (e.key === "Enter" && canAddCustom) add(query);
                }}
              />
              <CommandList>
                <CommandEmpty>
                  {canAddCustom ? (
                    <button
                      type="button"
                      onClick={() => add(query)}
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-accent"
                    >
                      <Plus className="h-3.5 w-3.5 text-primary" />
                      Add “{normalized(query)}”
                    </button>
                  ) : (
                    <p className="px-3 py-4 text-center text-xs text-muted-foreground">
                      {alreadyAdded.has(normalized(query)) ? "Already on your watchlist." : "No matches."}
                    </p>
                  )}
                </CommandEmpty>
                {grouped.map(({ group, symbols }) => (
                  <CommandGroup key={group} heading={group}>
                    {symbols.map((s) => (
                      <CommandItem key={s} value={s} onSelect={() => add(s)}>
                        {s}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                ))}
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      </div>

      {value.length === 0 ? (
        <EmptyState
          icon={ListPlus}
          title="No instruments yet"
          description="Add the symbols you trade most — they'll show up as quick picks across the Dashboard and trade log."
          compact
          actions={
            <Button type="button" size="sm" variant="outline" onClick={() => setOpen(true)}>
              <Plus className="h-3.5 w-3.5" /> Add instrument
            </Button>
          }
        />
      ) : (
        <div className="flex flex-wrap gap-2">
          {value.map((symbol, i) => (
            <span
              key={symbol}
              className={cn(
                "group flex items-center gap-1 rounded-full border border-border/70 bg-surface-2/50 py-1 pl-3 pr-1.5 text-xs font-semibold",
                i === 0 && "border-primary/40 bg-primary/[0.07] text-primary",
              )}
            >
              {i === 0 && <Star className="h-3 w-3 shrink-0 fill-primary text-primary" />}
              {symbol}
              <span className="ml-0.5 flex items-center opacity-0 transition-opacity group-hover:opacity-100">
                <button
                  type="button"
                  disabled={i === 0}
                  onClick={() => move(i, -1)}
                  aria-label={`Move ${symbol} earlier`}
                  className="grid h-5 w-5 place-items-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-0"
                >
                  <ChevronLeft className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  disabled={i === value.length - 1}
                  onClick={() => move(i, 1)}
                  aria-label={`Move ${symbol} later`}
                  className="grid h-5 w-5 place-items-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-0"
                >
                  <ChevronRight className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => remove(symbol)}
                  aria-label={`Remove ${symbol}`}
                  className="grid h-5 w-5 place-items-center rounded-full text-muted-foreground hover:bg-loss/15 hover:text-loss"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
