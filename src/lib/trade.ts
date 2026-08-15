export type Direction = "buy" | "sell";

export type Trade = {
  id: string;
  symbol: string;
  direction: Direction;
  lots: number;
  openPrice: number;
  closePrice: number;
  sl?: number;
  tp?: number;
  mfe?: number;
  mae?: number;
  openTime: string;
  closeTime: string;
  profit: number;
  strategy?: string;
  tags: string[];
  emotion?: Emotion;
  rating?: number;
  notes?: string;
  screenshot?: string;
  rulesFollowed?: boolean;
};

export type Emotion = "calm" | "confident" | "fomo" | "revenge" | "anxious" | "greedy" | "bored";

export const EMOTIONS: { id: Emotion; label: string; tone: "good" | "warn" | "bad" }[] = [
  { id: "calm", label: "Calm", tone: "good" },
  { id: "confident", label: "Confident", tone: "good" },
  { id: "anxious", label: "Anxious", tone: "warn" },
  { id: "bored", label: "Bored", tone: "warn" },
  { id: "fomo", label: "FOMO", tone: "bad" },
  { id: "greedy", label: "Greedy", tone: "bad" },
  { id: "revenge", label: "Revenge", tone: "bad" },
];

export type DerivedTrade = Trade & {
  pips: number;
  session: Session;
  holdingMinutes: number;
  date: string;
  isWin: boolean;
  rMultiple: number | null;
  riskAmount: number | null;
  weekday: number;
  hour: number;
  mfePips: number | null;
  maePips: number | null;
};

export type Session = "Asian" | "London" | "London / New York" | "New York";

export type AssetClass = "Stocks" | "Crypto" | "Forex" | "Options" | "Futures";

const CRYPTO_BASES = ["BTC", "ETH", "SOL", "XRP", "DOGE", "ADA", "LTC", "BNB", "AVAX", "MATIC", "DOT", "LINK", "TON"];
const FUTURES_PREFIXES = [
  "NAS100", "US30", "SPX500", "SPX", "GER40", "UK100", "JP225", "DAX", "DOW",
  "RUSSELL", "VIX", "WTI", "BRENT", "XAU", "XAG", "OIL", "NQ", "ES", "YM", "GC", "CL",
];
const OPTION_PATTERN = /^[A-Z]{1,6}\d{6}[CP]\d+(\.\d+)?$/;
const FOREX_PATTERN = /^[A-Z]{6}$/;

/** Infers a broad asset class from a trade's symbol so trades can be grouped without an explicit field. */
export function assetClassOf(symbol = ""): AssetClass {
  const s = symbol.toUpperCase().trim();
  if (OPTION_PATTERN.test(s)) return "Options";
  if (CRYPTO_BASES.some((base) => s.startsWith(base))) return "Crypto";
  if (FUTURES_PREFIXES.some((prefix) => s.startsWith(prefix))) return "Futures";
  if (FOREX_PATTERN.test(s)) return "Forex";
  return "Stocks";
}

export function pipSize(symbol = "") {
  const s = symbol.toUpperCase();
  if (s.includes("JPY")) return 0.01;
  if (s.includes("XAU") || s.includes("GOLD")) return 0.1;
  if (s.includes("XAG") || s.includes("SILVER")) return 0.01;
  if (s.includes("BTC") || s.includes("ETH")) return 1;
  if (/US30|NAS|SPX|DOW|GER|UK100|JP225/.test(s)) return 1;
  return 0.0001;
}

/**
 * Decimal places needed to display a raw price/point distance for a symbol without rounding
 * away real precision — high-volatility, wide-pip instruments (XAU/USD, indices, JPY crosses)
 * need fewer or different decimals than a 5-digit FX major.
 */
export function pricePrecision(symbol = "") {
  const s = symbol.toUpperCase();
  if (s.includes("JPY")) return 3;
  if (s.includes("XAU") || s.includes("GOLD")) return 2;
  if (s.includes("XAG") || s.includes("SILVER")) return 3;
  if (s.includes("BTC")) return 1;
  if (s.includes("ETH")) return 2;
  if (/US30|NAS|SPX|DOW|GER|UK100|JP225/.test(s)) return 1;
  return 5;
}

export function getSession(openTime: string): Session {
  const h = new Date(openTime).getUTCHours();
  if (h >= 7 && h < 12) return "London";
  if (h >= 12 && h < 16) return "London / New York";
  if (h >= 16 && h < 21) return "New York";
  return "Asian";
}

export function derive(t: Trade): DerivedTrade {
  const pip = pipSize(t.symbol);
  const dir = t.direction === "sell" ? -1 : 1;
  const diff = (t.closePrice - t.openPrice) * dir;
  const pips = pip ? diff / pip : 0;
  const open = new Date(t.openTime).getTime();
  const close = new Date(t.closeTime).getTime();
  const holdingMinutes = Math.max(0, Math.round((close - open) / 60000));

  let rMultiple: number | null = null;
  let riskAmount: number | null = null;
  if (t.sl && t.openPrice && pip) {
    const riskPips = Math.abs(t.openPrice - t.sl) / pip;
    if (riskPips > 0) {
      const perPip = Math.abs(t.profit) / Math.max(Math.abs(pips), 1e-9);
      riskAmount = riskPips * perPip;
      rMultiple = riskAmount > 0 ? t.profit / riskAmount : null;
    }
  }

  const d = new Date(t.openTime);
  return {
    ...t,
    pips,
    session: getSession(t.openTime),
    holdingMinutes,
    date: t.openTime.slice(0, 10),
    isWin: t.profit > 0,
    rMultiple,
    riskAmount,
    weekday: d.getUTCDay(),
    hour: d.getUTCHours(),
    mfePips: t.mfe != null && pip ? t.mfe / pip : null,
    maePips: t.mae != null && pip ? t.mae / pip : null,
  };
}

/* ── CSV import ─────────────────────────────────────────────────────────
   Universal broker/prop-firm CSV importer.
   Works with MT4 / MT5 statement exports, cTrader, Exness, IC Markets,
   OANDA, Interactive Brokers, and most prop-firm dashboard exports —
   without needing to know which one the user picked. It auto-detects the
   delimiter, matches a wide alias table of column names, and tolerates
   the date / number formatting quirks each platform uses.
   ────────────────────────────────────────────────────────────────────── */

/** Sniff the field delimiter from the header line (comma, semicolon, tab, pipe). */
export function detectDelimiter(headerLine: string): string {
  const candidates = [",", ";", "\t", "|"];
  let best = ",";
  let bestCount = -1;
  for (const d of candidates) {
    // count occurrences outside quotes
    let count = 0;
    let q = false;
    for (const c of headerLine) {
      if (c === '"') q = !q;
      else if (c === d && !q) count++;
    }
    if (count > bestCount) {
      bestCount = count;
      best = d;
    }
  }
  return bestCount > 0 ? best : ",";
}

export function splitCSVLine(line: string, delimiter = ",") {
  const out: string[] = [];
  let cur = "";
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      if (q && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else q = !q;
    } else if (c === delimiter && !q) {
      out.push(cur);
      cur = "";
    } else cur += c;
  }
  out.push(cur);
  return out.map((v) => v.trim());
}

/** Normalise a header (or alias) for matching: lowercase, strip everything but letters/digits. */
export const normHeader = (h: string) => h.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Split a CSV's header row into normalised header tokens, without parsing any data rows. */
export function extractCsvHeaders(text: string): string[] {
  const lines = text.replace(/^\uFEFF/, "").trim().split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (!lines.length) return [];
  const delimiter = detectDelimiter(lines[0]);
  return splitCSVLine(lines[0], delimiter).map(normHeader);
}

/** Canonical fields we need, and every header spelling seen across brokers/platforms. */
const FIELD_ALIASES: Record<string, string[]> = {
  id: ["ticket", "id", "orderid", "order", "positionid", "position", "deal", "dealid", "dealno", "ordernumber", "tradeid", "no", "transactionid"],
  symbol: ["symbol", "pair", "instrument", "market", "product", "asset"],
  direction: ["type", "direction", "side", "action", "buysell", "ordertype", "positiontype", "transactiontype"],
  lots: ["lots", "volume", "size", "quantity", "qty", "contracts", "units", "lotsize"],
  openPrice: ["openingprice", "openprice", "priceopen", "entry", "entryprice", "openrate", "price"],
  closePrice: ["closingprice", "closeprice", "priceclose", "exit", "exitprice", "closerate"],
  sl: ["stoploss", "sl", "stop", "slprice"],
  tp: ["takeprofit", "tp", "target", "tpprice"],
  mfe: ["mfe", "maxfavorableexcursion", "favorableexcursion", "runup", "maxrunup"],
  mae: ["mae", "maxadverseexcursion", "adverseexcursion", "drawdownpips", "maxdrawdownprice"],
  openTime: ["openingtimeutc", "opentimeutc", "opentime", "opendate", "openingtime", "entrytime", "entrydate", "timeopen", "opendatetime", "open"],
  closeTime: ["closingtimeutc", "closetimeutc", "closetime", "closedate", "closingtime", "exittime", "exitdate", "timeclose", "closedatetime", "close"],
  profit: ["profit", "pnl", "pl", "netprofit", "net", "result", "grossprofit", "realizedpl", "realizedprofit", "profitloss", "realizedpnl"],
  commission: ["commission", "commissions", "fee", "fees"],
  swap: ["swap", "swaps", "rollover", "storage", "interest", "interestcharges", "financing"],
  comment: ["comment", "comments", "strategy", "remark", "remarks", "notes"],
};

/** Row "type" values that mean the line is an account event, not a trade (common in MT4/MT5 statements). */
const NON_TRADE_TYPES = ["balance", "credit", "deposit", "withdrawal", "correction", "cancel", "canceled", "cancelled"];

/** Map every column of a header row to a canonical field name (or leave unmapped). */
function mapHeaders(headers: string[]): Record<string, number> {
  const normed = headers.map(normHeader);
  const map: Record<string, number> = {};

  // pass 1: exact match against alias list (first free header wins)
  for (const [field, aliases] of Object.entries(FIELD_ALIASES)) {
    const aliasSet = new Set(aliases.map(normHeader));
    const idx = normed.findIndex((h, i) => aliasSet.has(h) && !Object.values(map).includes(i));
    if (idx !== -1) map[field] = idx;
  }
  // pass 2: loose "contains" match for anything still unmapped, avoiding columns already claimed
  for (const [field, aliases] of Object.entries(FIELD_ALIASES)) {
    if (map[field] !== undefined) continue;
    const idx = normed.findIndex(
      (h, i) => !Object.values(map).includes(i) && aliases.some((a) => h.includes(normHeader(a)) && normHeader(a).length >= 3),
    );
    if (idx !== -1) map[field] = idx;
  }

  // pass 3: MT4/MT5's own "Closed Transactions" report reuses the literal header "Price"
  // for BOTH open and close price. If closePrice never got its own column, look for a second
  // "price"-ish column positioned after the close-time column and claim that one.
  if (map.closePrice === undefined && map.openPrice !== undefined) {
    const anchor = map.closeTime ?? map.openTime ?? map.openPrice;
    const idx = normed.findIndex((h, i) => i > anchor && i !== map.openPrice && /price|rate/.test(h) && !Object.values(map).includes(i));
    if (idx !== -1) map.closePrice = idx;
  }

  return map;
}

/** Parse a number regardless of "1,234.56", "1.234,56", "1234,56" or currency-symbol formatting. */
function parseFlexibleNumber(raw?: string): number {
  let v = String(raw ?? "").trim();
  if (!v) return 0;
  v = v.replace(/[^0-9.,-]/g, "");
  if (!v) return 0;
  const lastComma = v.lastIndexOf(",");
  const lastDot = v.lastIndexOf(".");
  if (lastComma !== -1 && lastDot !== -1) {
    // whichever separator appears last is the decimal point; the other is a thousands separator
    if (lastComma > lastDot) v = v.replace(/\./g, "").replace(",", ".");
    else v = v.replace(/,/g, "");
  } else if (lastComma !== -1) {
    // only commas present — treat as decimal separator unless it looks like grouping (xxx,xxx)
    const after = v.length - lastComma - 1;
    v = after === 3 && v.indexOf(",") !== lastComma ? v.replace(/,/g, "") : v.replace(",", ".");
  }
  const n = parseFloat(v);
  return isNaN(n) ? 0 : n;
}

/** Parse a timestamp across the date formats real brokers actually export. */
function parseFlexibleDate(raw?: string): number | null {
  const v = String(raw ?? "").trim();
  if (!v) return null;

  // plain ISO / RFC formats the runtime already understands
  let ms = new Date(v).getTime();
  if (!isNaN(ms)) return ms;

  // MT4/MT5 statement style: 2024.01.15 10:30:00  or  2024.01.15 10:30
  let m = v.match(/^(\d{4})\.(\d{2})\.(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/);
  if (m) {
    ms = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] ?? 0));
    if (!isNaN(ms)) return ms;
  }

  // DD/MM/YYYY or MM/DD/YYYY (with optional time) — disambiguate by whichever part is >12
  m = v.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (m) {
    const [, a, b, y, hh, mm, ss] = m as unknown as string[];
    let day = +a, month = +b;
    if (day > 12 && month <= 12) {
      // already day-first, fine
    } else if (month > 12 && day <= 12) {
      [day, month] = [month, day]; // was actually month/day
    }
    ms = Date.UTC(+y, month - 1, day, +(hh ?? 0), +(mm ?? 0), +(ss ?? 0));
    if (!isNaN(ms)) return ms;
  }

  // Excel serial date (e.g. 45123.4375)
  if (/^\d{4,6}(\.\d+)?$/.test(v)) {
    const serial = parseFloat(v);
    ms = Math.round((serial - 25569) * 86400 * 1000);
    if (!isNaN(ms) && ms > 0) return ms;
  }

  // Unix timestamp, seconds or milliseconds
  if (/^\d{10}$/.test(v)) return parseInt(v, 10) * 1000;
  if (/^\d{13}$/.test(v)) return parseInt(v, 10);

  return null;
}

/** Strip broker-specific symbol suffixes (EURUSDm, EURUSD.a, EURUSD_ecn, GBPUSDpro, …). */
function cleanSymbol(raw: string): string {
  let s = raw.trim().toUpperCase();
  s = s.replace(/\.[A-Z0-9]+$/, ""); // EURUSD.a, EURUSD.raw
  s = s.replace(/[_-](ECN|RAW|PRO|MICRO|I|M)$/i, "");
  s = s.replace(/(M|PRO|ECN)$/i, (match, _p, offset) => (offset >= 5 ? "" : match)); // trailing broker suffix, not part of a short symbol
  return s;
}

export function parseCSV(text: string): Trade[] {
  const lines = text.replace(/^\uFEFF/, "").trim().split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];

  const delimiter = detectDelimiter(lines[0]);
  const headers = splitCSVLine(lines[0], delimiter);
  const map = mapHeaders(headers);

  // without at least a symbol/side and open+close timestamps we can't build a trade from this file
  if (map.openTime === undefined || map.closeTime === undefined) return [];
  const trades: Trade[] = [];

  for (let i = 1; i < lines.length; i++) {
    const vals = splitCSVLine(lines[i], delimiter);
    if (vals.length < 2) continue;

    const get = (field: string) => (map[field] !== undefined ? vals[map[field]] ?? "" : "");

    const rawType = get("direction").toLowerCase();
    if (NON_TRADE_TYPES.some((t) => rawType === t || rawType.includes(t))) continue;

    const openMs = parseFlexibleDate(get("openTime"));
    const closeMs = parseFlexibleDate(get("closeTime"));
    if (openMs === null || closeMs === null) continue;

    const symbol = cleanSymbol(get("symbol") || "UNKNOWN") || "UNKNOWN";
    const direction: Direction = /sell|short/.test(rawType) ? "sell" : "buy";

    const commission = parseFlexibleNumber(get("commission"));
    const swap = parseFlexibleNumber(get("swap"));
    const stated = get("profit");
    // most raw MT4/MT5 exports list gross profit separately from commission/swap —
    // roll them in so P&L matches what actually hit the account balance
    const profit = parseFlexibleNumber(stated) + (map.commission !== undefined ? commission : 0) + (map.swap !== undefined ? swap : 0);

    trades.push({
      id: get("id") || `csv-${i}-${Date.now()}`,
      symbol,
      direction,
      lots: parseFlexibleNumber(get("lots")),
      openPrice: parseFlexibleNumber(get("openPrice")),
      closePrice: parseFlexibleNumber(get("closePrice")),
      sl: parseFlexibleNumber(get("sl")) || undefined,
      tp: parseFlexibleNumber(get("tp")) || undefined,
      mfe: parseFlexibleNumber(get("mfe")) || undefined,
      mae: parseFlexibleNumber(get("mae")) || undefined,
      openTime: new Date(openMs).toISOString(),
      closeTime: new Date(closeMs).toISOString(),
      profit,
      strategy: get("comment") || undefined,
      tags: [],
    });
  }
  return trades;
}

/**
 * Explain *why* a CSV produced no trades, so the import dialog can give a specific,
 * actionable message instead of a generic "no valid rows found".
 * Returns null when the file looks fine (caller can just report "0 rows imported").
 */
export function diagnoseCSV(text: string): string | null {
  const lines = text.replace(/^\uFEFF/, "").trim().split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return "The file is empty.";
  if (lines.length < 2) return "The file only has a header row — no trades to import.";

  const delimiter = detectDelimiter(lines[0]);
  const headers = splitCSVLine(lines[0], delimiter);
  const map = mapHeaders(headers);

  if (map.openTime === undefined && map.closeTime === undefined) {
    return "Couldn't find open/close time columns. This may be a raw transaction ledger (one row per fill/execution) rather than a per-trade export — check your platform for a \"closed trades\" or \"trade history\" report instead.";
  }
  if (map.openTime === undefined) {
    return "Found a close time column but no open time column — this looks like an execution ledger rather than a paired open/close trade export.";
  }
  if (map.closeTime === undefined) {
    return "Found an open time column but no close time column — this looks like an execution ledger rather than a paired open/close trade export.";
  }
  if (map.symbol === undefined) {
    return "Couldn't find a symbol/instrument column, so rows can't be identified — check the file has a header row.";
  }
  return "Rows were found but none had a valid symbol plus parseable open and close timestamps — double check the date format in the file.";
}

export function tradesToCSV(trades: Trade[]) {
  const cols = [
    "id","symbol","type","lots","opening_price","closing_price","stop_loss","take_profit",
    "mfe","mae",
    "opening_time_utc","closing_time_utc","profit","strategy","tags","emotion","rating","rules_followed","notes",
  ];
  const rows = trades.map((t) =>
    [
      t.id, t.symbol, t.direction, t.lots, t.openPrice, t.closePrice, t.sl ?? "", t.tp ?? "",
      t.mfe ?? "", t.mae ?? "",
      t.openTime, t.closeTime, t.profit, t.strategy ?? "", t.tags.join("|"), t.emotion ?? "",
      t.rating ?? "", t.rulesFollowed ?? "", (t.notes ?? "").replace(/"/g, "'"),
    ]
      .map((v) => (String(v).includes(",") ? `"${v}"` : String(v)))
      .join(","),
  );
  return [cols.join(","), ...rows].join("\n");
}
