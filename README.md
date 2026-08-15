# Trading Journal — CSV Import/Analysis System

This is a from-scratch, standalone implementation covering all five prompts:

1. **Pluggable CSV architecture** — no single generic parser treats every broker the same.
2. **Exness parser**
3. **FTMO parser**
4. **cTrader parser (Pepperstone & others) and Interactive Brokers parser**
5. **Real async file/drop handling** (`fileImport.ts`) + a live demo drop-zone UI

## ⚠️ Please read before trusting this in production

I do **not** have your actual trading-journal codebase — only the compiled/minified
production build (`dist/assets/*.js`) you uploaded first, which can't be edited or
"fixed in place." So this isn't a patch to your existing CSV importer; it's a new,
self-contained module you (or your dev) drop into the real source project in place
of whatever generic CSV logic exists today.

Second, and more important for correctness: **I built the Exness and FTMO field
mappings from each broker's public documentation of their export formats, not from
a verified real export file.** I could not find an authoritative, byte-for-byte
sample of either broker's actual CSV headers to test against. I'm confident in the
overall shape (both run on MetaTrader 4/5, and MetaTrader's export formats are
well-documented), but exact header spelling/order can vary by account type, MT4 vs
MT5, and locale.

**To get this to 100% correctness**: export one real trade-history CSV from each
broker (redact account numbers/balances if you want, just keep the header row and
a few real data rows), and send them over. I'll adjust the alias tables in
`src/parsers/exness.ts` and `src/parsers/ftmo.ts` to match exactly — nothing else
in the system needs to change, that's the point of this architecture.

Until then, treat both parsers as "best-effort, needs verification against a real
file," and rely on the `issues[]` array + the generic-parser fallback warning to
catch cases where the mapping is wrong.

## Architecture (Prompt 1)

```
src/
  types.ts        — BrokerParser contract + NormalizedTrade shape (the seam)
  csvUtils.ts      — broker-agnostic CSV mechanics (delimiter sniffing, quoted
                     fields, number/date parsing) — no broker knowledge here
  registry.ts      — detection + dispatch: scores every registered parser,
                     picks the best match, falls back to generic + a warning
  analysis.ts      — stats computed only from NormalizedTrade[], never from
                     raw CSV — broker-agnostic by construction
  fileImport.ts    — async File/drop-in entry point: validates, reads, parses
                     (Prompt 5 — see below)
  parsers/
    generic.ts     — best-effort fallback, always flags itself as unverified
    exness.ts       — Exness-specific parser
    ftmo.ts          — FTMO-specific parser
    ctrader.ts       — cTrader-specific parser (Pepperstone & others)
    interactiveBrokers.ts — Interactive Brokers-specific parser
```

**Adding a new broker/prop firm later is: write one file implementing
`BrokerParser`, register it in `registry.ts`. Nothing else changes** — not
`analysis.ts`, not the detection logic, not the UI contract.

### Why not one generic parser?

Different brokers:
- use different column names for the same concept ("Ticket" vs "Deal" vs "Order")
- use different **row shapes** — Exness/MT4-style exports are one row per closed
  trade; MT5 "Deals" exports (common for FTMO) are one row per *execution*, so a
  single closed trade is two rows (an "in" deal and an "out" deal) that must be
  paired by position ID
- report P/L differently — some bundle commission/swap into "Profit", some don't
- use different non-trade row types (deposits, corrections) that must be excluded,
  not imported as zero-price trades

A single generic parser can't correctly handle all of that — it either breaks on
edge cases or silently mis-imports data (e.g. importing a deposit as a $0 trade,
or double-counting an MT5 deal pair as two separate trades). That's the bug this
whole system replaces.

### How detection works

`importCsv(text)`:
1. Reads the header row, asks every registered parser `detect(header, sampleRows)`
   for a confidence score (0–1).
2. Picks the highest scorer if it clears **0.5** confidence.
3. Below that threshold, falls back to `genericParser` and adds an `issues[]`
   entry telling the caller the format wasn't recognized — so the UI can warn
   the user instead of silently trusting an unverified mapping.
4. Callers can always force a specific broker: `importCsv(text, { brokerId: "ftmo" })`
   — needed because, as the test run below shows, an FTMO export in the older
   "Positions" (MT4-style) shape is column-for-column identical to Exness's
   Positions export. There's no way to tell them apart from content alone in that
   case; the UI should offer a broker-select dropdown as the source of truth
   (see `listSupportedBrokers()`), with auto-detect as a convenience default.

## Exness parser (Prompt 2)

File: `src/parsers/exness.ts`

Targets the "Positions" layout Exness produces from **Personal Area → Trading →
History of orders → Download CSV**, or an MT4/MT5 terminal export: one row per
closed trade, with `Open Time, Ticket, Symbol, Type, Volume, Open Price, S/L, T/P,
Close Time, Close Price, Commission, Swap, Profit[, Balance]`.

- Header matching is alias-based and whitespace/case-insensitive (handles
  `Open Time` / `open_time` / `OpenTime`), so minor formatting differences in the
  export don't break it.
- `Type` values that indicate account transactions (`balance`, `deposit`,
  `withdrawal`, `credit`, `correction`) are excluded from trades, not imported as
  zero-price trades with `pnl = 0`.
- Reports `netProfit = profit + commission + swap` separately from the broker's
  raw `profit` field, since Exness's "Profit" column does not include commission.

## FTMO parser (Prompt 3)

File: `src/parsers/ftmo.ts`

FTMO accounts run MT4 or MT5, and the export shape differs by platform — this
parser handles **both**:

- **Positions shape** (MT4-style, one row per closed trade) — same structure as
  Exness's export, parsed the same way.
- **Deals shape** (MT5-style, one row per execution) — the more common case for
  newer FTMO challenges. A closed trade appears as two linked rows sharing a
  `Position` id: a `Direction=in` row (the entry) and a `Direction=out` row (the
  exit). This parser detects the `Direction`/`Deal` columns, buckets rows by
  position id, and reconstructs one `NormalizedTrade` per position — summing
  commission/fee/swap/profit across both legs. Positions with only an `in` deal
  (no matching `out` yet) are reported as still-open trades, not dropped.

The `Direction` column is what lets this parser tell an MT5 deals export apart
from anything else in the registry — see `detect()` in `ftmo.ts` for the scoring.

## Other brokers & prop firms (Prompt 4)

The account picker (`lib/firms.ts`, in the app source alongside this library)
lists brokers/prop firms against one of four underlying **platforms** — that's
the level real coverage happens at, because that's what actually determines a
CSV's column shape:

| Platform  | Example firms                                                        | Parser |
|-----------|-----------------------------------------------------------------------|--------|
| `mt`      | Exness, IC Markets, XM, FXTM, Tickmill, FTMO, MyForexFunds, The5ers, FundedNext, Funding Pips, Alpha Capital | `exness.ts` / `ftmo.ts` (structurally identical MT4/MT5 export — see note below) |
| `ctrader` | Pepperstone and other cTrader-enabled brokers                         | `ctrader.ts` (new) |
| `ib`      | Interactive Brokers                                                   | `interactiveBrokers.ts` (new) |
| `generic` | OANDA, IG, XTB, TopStep, and other firms with a proprietary export we can't verify with confidence | `generic.ts` fallback, with a clear "unverified format" warning |

**Why not one bespoke parser per firm name?** Every MT4/MT5-based broker or
prop firm exports the exact same "Positions"/"Deals" report shape — that's a
platform export, not a broker one. Inventing different fake column spellings
per firm to satisfy "each broker has its own parser" would be worse than
useless: it would either duplicate `exness.ts`/`ftmo.ts` verbatim under new
names (no real difference, purely cosmetic) or, worse, guess at column names
that don't exist in the real export and silently corrupt the import. Instead,
firm-level correctness is enforced one layer up, in the app's
`lib/csvTemplates.ts`, which locks a chosen firm to its platform's real
signature before the file ever reaches this parser stage.

`ctrader.ts` and `interactiveBrokers.ts` cover the two platforms that *are*
structurally distinct from the MT family and from each other:

- **cTrader** — one row per closed position, `Entry`/`Closing` naming
  (`Position ID, Symbol, Direction, Volume, Entry Price, Entry Time, Closing
  Price, Closing Time, SL, TP, Gross Profit, Commission, Swap, Net Profit,
  Balance`). Net Profit is already inclusive of commission/swap, unlike MT's
  Profit column — the parser accounts for that instead of double-counting.
- **Interactive Brokers** — an Activity Statement "Trades" section: one row
  per *execution* (`Symbol, Date/Time, Quantity, T. Price, C. Price, Proceeds,
  Comm/Fee, Realized P/L, ...`), where side comes from the sign of Quantity
  and only rows with a non-zero Realized P/L represent a completed round-trip
  — an opening-only execution is reported via `issues[]`, not imported as a
  fabricated $0 closed trade.

Same caveat as Exness/FTMO applies: these were built from each platform's
documented export format, not a verified byte-for-byte real file — see
`samples/ctrader_sample.csv` / `samples/ib_sample.csv` and the header comment
in each parser file for exactly what to send to verify/correct them.

## Real file / drop handling (Prompt 5)

Everything above works on CSV **text** — `fileImport.ts` is the layer a real
"drop a CSV here" component sits on top of. `importCsvFile(file)`:

1. Rejects obviously-wrong input **before** doing any work: wrong extension,
   disallowed MIME type, empty file, oversized file (25 MB cap).
2. Reads the file asynchronously via `FileReader`, wrapped as a real
   `Promise` — so a caller can flip a loading flag on before the call and
   off only once it resolves, keeping the loading state up for the entire
   read+detect+parse duration rather than just the (synchronous) parse step.
3. Sniffs the read text for binary content (e.g. a `.csv`-renamed `.xlsx`
   file) and rejects it with a clear reason instead of feeding garbage into
   the parser.
4. Delegates to `importCsv()` and returns a typed result — either
   `{ ok: true, result }` (even a recognized-but-empty file, so the caller
   can show the specific per-row `issues[]`) or `{ ok: false, reason }` for
   anything that couldn't be read/parsed as CSV at all.

```ts
import { importCsvFile } from "./src";

setLoading(true);
const outcome = await importCsvFile(file); // real async read + parse
setLoading(false);

if (!outcome.ok) {
  showError(outcome.reason); // unsupported/invalid file — clearly indicated
} else {
  showTrades(outcome.result.trades); // imported trades, correctly mapped
}
```

### Live demo

`demo/` is a small, real drag-and-drop page exercising this exact flow end to
end (there's no editable app UI available to wire this into directly — see
"Integration into your real app" below).

```bash
npm run demo:build   # bundles demo/demo.ts -> demo/bundle.js with esbuild
```

Then open `demo/index.html` in a browser. Drop any file from `/samples`
(or your own broker export) onto the drop zone: it shows a loading spinner
for the full read+parse duration, then either a results table + stats, a
"format not recognized, best-effort parsed" warning (generic fallback), or a
clear rejection reason for a non-CSV/corrupted file — never a silent
mis-import.

## Usage

```ts
import { importCsv, computeStats, listSupportedBrokers } from "./src";

const csvText = await file.text();
const result = importCsv(csvText); // auto-detects broker

console.log(result.broker);              // "exness" | "ftmo" | "generic"
console.log(result.autoDetected);         // true unless brokerId was forced
console.log(result.trades);               // NormalizedTrade[]
console.log(result.issues);               // rows that were skipped/flagged, with reasons
console.log(result.detectionCandidates);  // every parser's confidence score, for a "did you mean X?" UI

// Explicit override (e.g. from a "select your broker" dropdown):
const forced = importCsv(csvText, { brokerId: "ftmo" });

// Broker-agnostic analysis:
const stats = computeStats(result.trades);
console.log(stats.winRate, stats.totalNetProfit, stats.profitFactor);

// For a broker-select dropdown:
listSupportedBrokers();
// [{ id: "exness", displayName: "Exness" }, { id: "ftmo", displayName: "FTMO" },
//  { id: "ctrader", displayName: "cTrader (Pepperstone & others)" },
//  { id: "ib", displayName: "Interactive Brokers" }]

// Real file/drop handling (Prompt 5) — see above:
import { importCsvFile } from "./src";
const outcome = await importCsvFile(file);
```

## Running the tests / demo

```bash
npm install       # or: npm install --save-dev typescript @types/node esbuild
npm test          # compiles + runs against the sample CSVs in /samples
npm run build     # compiles src/ to dist/ for integration into your app
npm run demo:build && open demo/index.html   # real drop-zone demo (Prompt 5)
```

`test/run.ts` runs every sample file through `importCsv()` and prints
detection scores, parsed trades, and stats — a quick way to confirm the system
works in your environment before wiring it into the real app.

## Sample files (`/samples`)

These are illustrative CSVs I constructed to exercise the parsers — **not**
verified real exports. Use them to confirm the code runs; don't treat their exact
column layout as gospel for your real broker files. Replace/extend them once you
send real exports.

- `exness_sample.csv` — Positions-style, includes a deposit row (must be
  correctly excluded) and an open (unclosed) trade.
- `ftmo_sample_deals.csv` — MT5 Deals-style, includes a balance/deposit deal row
  and two properly paired in/out trades.
- `ftmo_sample_positions.csv` — MT4 Positions-style, demonstrates the
  Exness/FTMO ambiguity discussed above (needs an explicit `brokerId` override
  to be attributed to FTMO instead of Exness).
- `ctrader_sample.csv` — includes a losing trade, a winning trade, and a still-
  open position (no closing time/price yet).
- `ib_sample.csv` — includes both the opening and closing execution row for
  two round-trip trades, plus one opening-only execution with no matching
  close yet (must be excluded, not imported as a $0 trade).
- `unsupported_sample.csv` — a non-trade CSV (unrelated columns entirely), for
  exercising the generic-fallback / "format not recognized" path end to end.

## Integration into your real app

1. Copy `src/` into your project (e.g. `src/csv-import/`).
2. Replace whatever calls the old generic CSV parser with `importCsv(text)`.
3. Wire `result.issues` into your UI as warnings/errors rather than swallowing them.
4. Add a broker-select control using `listSupportedBrokers()` so users aren't
   solely dependent on auto-detection (needed for the Exness/FTMO Positions-shape
   ambiguity noted above).
5. Send me a real sample export from each broker so I can verify/correct the
   alias tables against ground truth.
