/**
 * ftmo.ts
 * -----------------------------------------------------------------------
 * FTMO-specific CSV parser.
 *
 * FTMO accounts run on MetaTrader 4 or MetaTrader 5, and traders export
 * history from the FTMO Client Area / MT4-5 terminal in one of two shapes:
 *
 *   A) "Positions" style (MT4 default, one row per closed trade):
 *      Open Time, Ticket, Symbol, Type, Volume, Open Price, S/L, T/P,
 *      Close Time, Close Price, Commission, Swap, Profit
 *      -> structurally identical to the Exness Positions export, so this
 *         parser reuses the same row-mapping approach for that shape.
 *
 *   B) "Deals" style (MT5 default, one row PER EXECUTION — a closed trade
 *      is TWO rows: an "in" deal that opens the position and an "out"
 *      deal that closes it, linked by a shared Position id):
 *      Time, Deal, Symbol, Type, Direction, Volume, Price, Order,
 *      Commission, Fee, Swap, Profit, Balance, Comment
 *
 * The "Direction" column (in/out/inout) only appears in the MT5 deals
 * ledger — that's the reliable signal this parser uses to tell the two
 * shapes apart and, within FTMO exports specifically, to distinguish
 * from a plain Exness-style Positions file.
 *
 * IMPORTANT — please verify against a real export:
 * This is built from FTMO's documented MT4/MT5 statement structure, not
 * a verified byte-for-byte sample file. If your actual export's headers
 * differ, send one real export (blank out account numbers/prices) and
 * I'll tighten the alias table and detect() heuristic below — nothing
 * else in the system needs to change.
 * -----------------------------------------------------------------------
 */
import {
  detectDelimiter,
  mapHeaderAliases,
  normalizeHeader,
  parseBrokerTimestamp,
  parseNumber,
  splitCsvLine,
  splitLines,
} from "../csvUtils";
import type { BrokerParser, NormalizedTrade, ParseIssue, ParseResult, TradeSide } from "../types";

// --- Positions-style aliases (shape A) ---------------------------------
const POSITIONS_ALIASES: Record<string, string[]> = {
  id: ["ticket", "order", "orderid", "position", "positionid", "#"],
  openTime: ["opentime", "time"],
  symbol: ["symbol", "instrument"],
  side: ["type"],
  volume: ["volume", "size", "lots"],
  openPrice: ["openprice", "priceopen", "price"],
  stopLoss: ["sl", "s/l", "stoploss"],
  takeProfit: ["tp", "t/p", "takeprofit"],
  closeTime: ["closetime", "timeclose"],
  closePrice: ["closeprice", "priceclose"],
  commission: ["commission"],
  swap: ["swap"],
  profit: ["profit"],
  balance: ["balance"],
  comment: ["comment"],
};

// --- Deals-style aliases (shape B) --------------------------------------
const DEALS_ALIASES: Record<string, string[]> = {
  dealId: ["deal", "dealid"],
  positionId: ["position", "positionid", "order", "orderid"],
  time: ["time"],
  symbol: ["symbol", "instrument"],
  side: ["type"],
  direction: ["direction"],
  volume: ["volume", "size", "lots"],
  price: ["price"],
  commission: ["commission"],
  fee: ["fee"],
  swap: ["swap"],
  profit: ["profit"],
  balance: ["balance"],
  comment: ["comment"],
};

const NON_TRADE_TYPES = new Set(["balance", "credit", "deposit", "withdrawal", "correction"]);

function normalizeSide(raw: string | undefined): TradeSide | null {
  const v = (raw ?? "").trim().toLowerCase();
  if (v === "buy" || v.startsWith("buy")) return "buy";
  if (v === "sell" || v.startsWith("sell")) return "sell";
  return null;
}

function isDealsShape(normalizedHeaders: string[]): boolean {
  return normalizedHeaders.includes("direction") && normalizedHeaders.includes("deal");
}

export const ftmoParser: BrokerParser = {
  id: "ftmo",
  displayName: "FTMO",

  detect(headerRow, sampleDataLines): number {
    const normalized = headerRow.map(normalizeHeader);
    let score = 0;

    if (isDealsShape(normalized)) {
      // Strong, distinctive signal for the MT5 deals ledger FTMO exports commonly use.
      score += 0.55;
      if (normalized.includes("symbol") && normalized.includes("volume") && normalized.includes("profit")) {
        score += 0.25;
      }
      if (normalized.includes("fee")) score += 0.1; // FTMO statements commonly separate "Fee" from "Commission"
      const directionIdx = normalized.indexOf("direction");
      const sampleDirectionValues = sampleDataLines
        .slice(0, 6)
        .map((l) => splitCsvLine(l, detectDelimiter(headerRow.join(","))))
        .map((f) => f[directionIdx])
        .filter(Boolean);
      if (sampleDirectionValues.some((v) => /^(in|out|inout)$/i.test((v ?? "").trim()))) {
        score += 0.1;
      }
      return Math.max(0, Math.min(1, score));
    }

    // Positions-style shape — structurally close to Exness, so we only
    // score it moderately here; without a "Direction"/"Deal" column or an
    // explicit user override we can't reliably tell FTMO's MT4 export
    // apart from Exness's. detectParser() will surface both as candidates
    // and prefer whichever scores higher; ties fall back to generic with
    // a prompt for the user to confirm the broker.
    const must = ["symbol", "type", "volume"].map(normalizeHeader);
    const hasAllMust = must.every((m) => normalized.includes(m));
    const hasOpenTime = normalized.includes("opentime") || normalized.includes("time");
    if (hasAllMust && hasOpenTime && normalized.includes("s/l") && normalized.includes("t/p")) {
      score = 0.3; // plausible but ambiguous with Exness — needs user confirmation to prefer over it
    }
    return score;
  },

  parse(csvText: string): ParseResult {
    const lines = splitLines(csvText);
    const issues: ParseIssue[] = [];

    if (lines.length === 0) {
      return {
        broker: "ftmo",
        brokerDisplayName: "FTMO",
        trades: [],
        issues: [{ row: 0, message: "File is empty." }],
        skippedRows: 0,
        totalDataRows: 0,
      };
    }

    const delimiter = detectDelimiter(lines[0]);
    const headerRow = splitCsvLine(lines[0], delimiter);
    const normalizedHeaders = headerRow.map(normalizeHeader);

    if (isDealsShape(normalizedHeaders)) {
      return parseDealsShape(headerRow, lines.slice(1), delimiter, issues);
    }
    return parsePositionsShape(headerRow, lines.slice(1), delimiter, issues);
  },
};

function parsePositionsShape(
  headerRow: string[],
  dataLines: string[],
  delimiter: string,
  issues: ParseIssue[]
): ParseResult {
  const cols = mapHeaderAliases(headerRow, POSITIONS_ALIASES);
  const required: Array<keyof typeof POSITIONS_ALIASES> = ["symbol", "side", "openTime", "openPrice"];
  const missing = required.filter((k) => cols[k] === undefined);

  if (missing.length > 0) {
    issues.push({
      row: 0,
      message: `FTMO parser (positions layout) could not find required column(s): ${missing.join(", ")}. Detected headers: ${headerRow.join(" | ")}`,
    });
    return {
      broker: "ftmo",
      brokerDisplayName: "FTMO",
      trades: [],
      issues,
      skippedRows: 0,
      totalDataRows: dataLines.length,
    };
  }

  const trades: NormalizedTrade[] = [];
  let skipped = 0;

  dataLines.forEach((line, i) => {
    const rowNum = i + 2;
    const fields = splitCsvLine(line, delimiter);
    const raw: Record<string, string> = {};
    headerRow.forEach((h, idx) => (raw[h] = fields[idx] ?? ""));

    const typeRaw = fields[cols.side];
    if (NON_TRADE_TYPES.has((typeRaw ?? "").trim().toLowerCase())) {
      skipped++;
      return;
    }

    const side = normalizeSide(typeRaw);
    const symbol = fields[cols.symbol];
    const openTime = parseBrokerTimestamp(fields[cols.openTime]);
    const openPrice = parseNumber(fields[cols.openPrice]);

    if (!side || !symbol || !openTime || openPrice === null) {
      issues.push({
        row: rowNum,
        message: "Skipped row: missing/unparseable symbol, type, open time, or open price.",
        raw,
      });
      skipped++;
      return;
    }

    const commission = parseNumber(cols.commission !== undefined ? fields[cols.commission] : undefined) ?? 0;
    const swap = parseNumber(cols.swap !== undefined ? fields[cols.swap] : undefined) ?? 0;
    const profit = parseNumber(cols.profit !== undefined ? fields[cols.profit] : undefined) ?? 0;

    trades.push({
      id: (cols.id !== undefined ? fields[cols.id] : undefined) || `ftmo-row-${rowNum}`,
      broker: "ftmo",
      symbol,
      side,
      volume: parseNumber(cols.volume !== undefined ? fields[cols.volume] : undefined) ?? 0,
      openTime,
      closeTime: parseBrokerTimestamp(cols.closeTime !== undefined ? fields[cols.closeTime] : undefined),
      openPrice,
      closePrice: parseNumber(cols.closePrice !== undefined ? fields[cols.closePrice] : undefined),
      stopLoss: parseNumber(cols.stopLoss !== undefined ? fields[cols.stopLoss] : undefined),
      takeProfit: parseNumber(cols.takeProfit !== undefined ? fields[cols.takeProfit] : undefined),
      commission,
      swap,
      profit,
      netProfit: profit + commission + swap,
      balanceAfter: parseNumber(cols.balance !== undefined ? fields[cols.balance] : undefined),
      comment: (cols.comment !== undefined ? fields[cols.comment] : undefined) || null,
      raw,
    });
  });

  return {
    broker: "ftmo",
    brokerDisplayName: "FTMO",
    trades,
    issues,
    skippedRows: skipped,
    totalDataRows: dataLines.length,
  };
}

function parseDealsShape(
  headerRow: string[],
  dataLines: string[],
  delimiter: string,
  issues: ParseIssue[]
): ParseResult {
  const cols = mapHeaderAliases(headerRow, DEALS_ALIASES);
  const required: Array<keyof typeof DEALS_ALIASES> = ["positionId", "symbol", "side", "direction", "time", "price"];
  const missing = required.filter((k) => cols[k] === undefined);

  if (missing.length > 0) {
    issues.push({
      row: 0,
      message: `FTMO parser (deals layout) could not find required column(s): ${missing.join(", ")}. Detected headers: ${headerRow.join(" | ")}`,
    });
    return {
      broker: "ftmo",
      brokerDisplayName: "FTMO",
      trades: [],
      issues,
      skippedRows: 0,
      totalDataRows: dataLines.length,
    };
  }

  // Each closed trade = an "in" deal (open) + an "out" deal (close) sharing a Position id.
  // We do a first pass to bucket deals by position, then build one NormalizedTrade per position.
  interface RawDeal {
    rowNum: number;
    fields: string[];
    raw: Record<string, string>;
    direction: string;
  }
  const byPosition = new Map<string, RawDeal[]>();
  let skipped = 0;

  dataLines.forEach((line, i) => {
    const rowNum = i + 2;
    const fields = splitCsvLine(line, delimiter);
    const raw: Record<string, string> = {};
    headerRow.forEach((h, idx) => (raw[h] = fields[idx] ?? ""));

    const typeRaw = fields[cols.side];
    if (NON_TRADE_TYPES.has((typeRaw ?? "").trim().toLowerCase())) {
      skipped++; // balance/deposit/withdrawal deal row
      return;
    }

    const positionId = fields[cols.positionId];
    const direction = (fields[cols.direction] ?? "").trim().toLowerCase();
    if (!positionId || !direction) {
      issues.push({ row: rowNum, message: "Skipped deal row: missing position id or direction.", raw });
      skipped++;
      return;
    }

    const bucket = byPosition.get(positionId) ?? [];
    bucket.push({ rowNum, fields, raw, direction });
    byPosition.set(positionId, bucket);
  });

  const trades: NormalizedTrade[] = [];

  for (const [positionId, deals] of byPosition.entries()) {
    const entry = deals.find((d) => d.direction === "in");
    const exit = deals.find((d) => d.direction === "out");

    if (!entry) {
      issues.push({
        row: deals[0].rowNum,
        message: `Position ${positionId}: no "in" (entry) deal found — skipping.`,
      });
      continue;
    }

    const symbol = entry.fields[cols.symbol];
    const side = normalizeSide(entry.fields[cols.side]);
    const openTime = parseBrokerTimestamp(entry.fields[cols.time]);
    const openPrice = parseNumber(entry.fields[cols.price]);
    const volume = parseNumber(entry.fields[cols.volume]) ?? 0;

    if (!symbol || !side || !openTime || openPrice === null) {
      issues.push({
        row: entry.rowNum,
        message: "Skipped position: entry deal missing symbol/type/time/price.",
        raw: entry.raw,
      });
      continue;
    }

    // Sum commission/swap/profit across both legs — MT5 typically posts
    // commission on the entry, and commission+swap+profit on the exit.
    const legs = exit ? [entry, exit] : [entry];
    const commission = legs.reduce((sum, d) => sum + (parseNumber(d.fields[cols.commission]) ?? 0), 0);
    const fee = legs.reduce((sum, d) => sum + (parseNumber(cols.fee !== undefined ? d.fields[cols.fee] : undefined) ?? 0), 0);
    const swap = legs.reduce((sum, d) => sum + (parseNumber(d.fields[cols.swap]) ?? 0), 0);
    const profit = legs.reduce((sum, d) => sum + (parseNumber(d.fields[cols.profit]) ?? 0), 0);

    if (!exit) {
      issues.push({
        row: entry.rowNum,
        message: `Position ${positionId}: no "out" (exit) deal found yet — treating as an open position.`,
      });
    }

    trades.push({
      id: positionId,
      broker: "ftmo",
      symbol,
      side,
      volume,
      openTime,
      closeTime: exit ? parseBrokerTimestamp(exit.fields[cols.time]) : null,
      openPrice,
      closePrice: exit ? parseNumber(exit.fields[cols.price]) : null,
      stopLoss: null, // not present in the deals ledger; only in the positions/orders report
      takeProfit: null,
      commission,
      swap,
      profit,
      netProfit: profit + commission + fee + swap,
      balanceAfter: exit ? parseNumber(cols.balance !== undefined ? exit.fields[cols.balance] : undefined) : null,
      comment: (cols.comment !== undefined ? exit?.fields[cols.comment] ?? entry.fields[cols.comment] : undefined) || null,
      raw: exit ? exit.raw : entry.raw,
    });
  }

  return {
    broker: "ftmo",
    brokerDisplayName: "FTMO",
    trades,
    issues,
    skippedRows: skipped,
    totalDataRows: dataLines.length,
  };
}
