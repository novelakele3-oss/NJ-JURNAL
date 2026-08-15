/**
 * interactiveBrokers.ts
 * -----------------------------------------------------------------------
 * Interactive Brokers-specific CSV parser, targeting the "Trades" section
 * of an IB Activity Statement / Flex Query export — structurally very
 * different from retail FX platform exports (no explicit "open row" +
 * "close row" pairing by default; each execution is one line, and
 * IB marks realized-close executions with a non-empty "Realized P/L").
 *
 * Typical header:
 *
 *   Symbol, Date/Time, Quantity, T. Price, C. Price, Proceeds, Comm/Fee,
 *   Basis, Realized P/L, MTM P/L, Code
 *
 * Sign convention: Quantity is negative for a sell/short execution,
 * positive for buy/long. "T. Price" is the transaction (execution) price;
 * "C. Price" is IB's close/mark reference price used to compute P/L.
 *
 * This parser only imports rows IB has already realized a P/L for
 * (non-empty "Realized P/L", not "0"/blank) since those are the rows
 * that represent a completed round-trip — opening-only executions have
 * no close price/time yet and are reported via `issues` instead of
 * silently fabricated close data.
 *
 * IMPORTANT — please verify against a real export:
 * Built from IB's documented Activity Statement "Trades" section column
 * set, not a verified byte-for-byte sample file. If a real export's
 * headers differ (e.g. a custom Flex Query column selection), send one
 * (blank out account numbers/prices) and the alias table / detect()
 * heuristic below can be tightened — nothing else in the system needs
 * to change.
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

const ALIASES: Record<string, string[]> = {
  symbol: ["symbol"],
  dateTime: ["datetime", "tradedate", "date"],
  quantity: ["quantity", "qty"],
  tPrice: ["tprice", "traderprice", "price"],
  cPrice: ["cprice", "closeprice"],
  proceeds: ["proceeds"],
  commission: ["commfee", "commission", "commfees"],
  realizedPl: ["realizedpl", "realizedprofitloss", "realizedpnl"],
  code: ["code", "notes"],
};

function sideFromQuantity(qty: number | null): TradeSide | null {
  if (qty === null || qty === 0) return null;
  return qty > 0 ? "buy" : "sell";
}

export const interactiveBrokersParser: BrokerParser = {
  id: "ib",
  displayName: "Interactive Brokers",

  detect(headerRow): number {
    const normalized = headerRow.map(normalizeHeader);
    let score = 0;

    const hasTPrice = normalized.includes("tprice");
    const hasCPrice = normalized.includes("cprice");
    const hasProceeds = normalized.includes("proceeds");
    const hasRealizedPl = normalized.includes("realizedpl");
    const hasCommFee = normalized.includes("commfee");

    // "T. Price" / "C. Price" is a distinctive IB statement naming
    // convention no other supported platform uses.
    if (!hasTPrice && !hasCPrice) return 0;

    if (hasTPrice) score += 0.25;
    if (hasCPrice) score += 0.2;
    if (hasProceeds) score += 0.2;
    if (hasRealizedPl) score += 0.2;
    if (hasCommFee) score += 0.15;

    return Math.max(0, Math.min(1, score));
  },

  parse(csvText: string): ParseResult {
    const lines = splitLines(csvText);
    const issues: ParseIssue[] = [];

    if (lines.length === 0) {
      return {
        broker: "ib",
        brokerDisplayName: "Interactive Brokers",
        trades: [],
        issues: [{ row: 0, message: "File is empty." }],
        skippedRows: 0,
        totalDataRows: 0,
      };
    }

    const delimiter = detectDelimiter(lines[0]);
    const headerRow = splitCsvLine(lines[0], delimiter);
    const cols = mapHeaderAliases(headerRow, ALIASES);

    const required: Array<keyof typeof ALIASES> = ["symbol", "dateTime", "quantity", "tPrice"];
    const missing = required.filter((k) => cols[k] === undefined);
    if (missing.length > 0) {
      issues.push({
        row: 0,
        message: `Interactive Brokers parser could not find required column(s): ${missing.join(", ")}. Detected headers: ${headerRow.join(" | ")}`,
      });
      return {
        broker: "ib",
        brokerDisplayName: "Interactive Brokers",
        trades: [],
        issues,
        skippedRows: 0,
        totalDataRows: lines.length - 1,
      };
    }

    const dataLines = lines.slice(1);
    const trades: NormalizedTrade[] = [];
    let skipped = 0;

    dataLines.forEach((line, i) => {
      const rowNum = i + 2;
      const fields = splitCsvLine(line, delimiter);
      const raw: Record<string, string> = {};
      headerRow.forEach((h, idx) => (raw[h] = fields[idx] ?? ""));

      const symbol = fields[cols.symbol];
      const dateTime = parseBrokerTimestamp(fields[cols.dateTime]);
      const quantity = parseNumber(fields[cols.quantity]);
      const tPrice = parseNumber(fields[cols.tPrice]);
      const side = sideFromQuantity(quantity);

      if (!symbol || !dateTime || tPrice === null || !side) {
        issues.push({
          row: rowNum,
          message: "Skipped row: missing/unparseable symbol, date/time, quantity, or T. Price.",
          raw,
        });
        skipped++;
        return;
      }

      const realizedPl = cols.realizedPl !== undefined ? parseNumber(fields[cols.realizedPl]) : null;
      const commission = parseNumber(cols.commission !== undefined ? fields[cols.commission] : undefined) ?? 0;
      const cPrice = parseNumber(cols.cPrice !== undefined ? fields[cols.cPrice] : undefined);

      // Only rows IB has realized a non-zero P/L for represent a completed round-trip we
      // can safely report as a closed trade; an opening-only execution has no close data
      // yet and would otherwise be mis-imported as a zero-P/L closed trade.
      if (realizedPl === null || realizedPl === 0) {
        issues.push({
          row: rowNum,
          message:
            "Skipped row: no realized P/L on this execution — likely an opening trade with no matching close yet in this statement.",
          raw,
        });
        skipped++;
        return;
      }

      trades.push({
        id: `ib-row-${rowNum}`,
        broker: "ib",
        symbol,
        side,
        volume: Math.abs(quantity ?? 0),
        openTime: dateTime,
        closeTime: dateTime,
        openPrice: tPrice,
        closePrice: cPrice,
        stopLoss: null,
        takeProfit: null,
        commission,
        swap: 0,
        profit: realizedPl,
        netProfit: realizedPl + commission,
        balanceAfter: null,
        comment: (cols.code !== undefined ? fields[cols.code] : undefined) || null,
        raw,
      });
    });

    return {
      broker: "ib",
      brokerDisplayName: "Interactive Brokers",
      trades,
      issues,
      skippedRows: skipped,
      totalDataRows: dataLines.length,
    };
  },
};
