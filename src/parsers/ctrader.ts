/**
 * ctrader.ts
 * -----------------------------------------------------------------------
 * cTrader-specific CSV parser (Pepperstone and other cTrader-enabled
 * brokers export trade history from the cTrader "History" tab in this
 * shape). Structurally distinct from the MetaTrader-family exports
 * (Exness/FTMO): one row per closed position, entry/close fields use
 * "Entry"/"Closing" naming instead of "Open"/"Close", and profit is
 * reported net-of-costs as "Net Profit" alongside a separate gross figure.
 *
 * Typical header (column order can shift slightly by account currency /
 * app version, which is why we match by alias, not fixed index):
 *
 *   Position ID, Symbol, Direction, Volume, Entry Price, Entry Time,
 *   Closing Price, Closing Time, SL, TP, Pips, Gross Profit, Commission,
 *   Swap, Net Profit, Balance
 *
 * IMPORTANT — please verify against a real export:
 * Built from cTrader's documented trade-history export columns, not a
 * verified byte-for-byte sample file. If a real export's headers differ,
 * send one (blank out account numbers/prices) and the alias table /
 * detect() heuristic below can be tightened — nothing else in the system
 * needs to change.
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
  id: ["positionid", "position", "id", "#"],
  symbol: ["symbol", "instrument"],
  side: ["direction", "type", "side"],
  volume: ["volume", "size", "lots", "quantity"],
  openTime: ["entrytime", "entrytimeutc", "opentime"],
  openPrice: ["entryprice", "openprice"],
  closeTime: ["closingtime", "closingtimeutc", "closetime"],
  closePrice: ["closingprice", "closeprice"],
  stopLoss: ["sl", "stoploss"],
  takeProfit: ["tp", "takeprofit"],
  commission: ["commission"],
  swap: ["swap"],
  profit: ["netprofit", "profit"],
  grossProfit: ["grossprofit"],
  balance: ["balance"],
  comment: ["comment", "label"],
};

function normalizeSide(raw: string | undefined): TradeSide | null {
  const v = (raw ?? "").trim().toLowerCase();
  if (v === "buy" || v.startsWith("buy") || v.startsWith("long")) return "buy";
  if (v === "sell" || v.startsWith("sell") || v.startsWith("short")) return "sell";
  return null;
}

export const ctraderParser: BrokerParser = {
  id: "ctrader",
  displayName: "cTrader (Pepperstone & others)",

  detect(headerRow): number {
    const normalized = headerRow.map(normalizeHeader);
    let score = 0;

    // Distinctive cTrader column names — "Entry"/"Closing" naming and
    // "Position ID" are not used by the MT4/MT5-family exports.
    const hasPositionId = normalized.includes("positionid");
    const hasEntry = normalized.includes("entryprice") && normalized.includes("entrytime");
    const hasClosing = normalized.includes("closingprice") && normalized.includes("closingtime");
    const hasDirection = normalized.includes("direction");
    const hasNetProfit = normalized.includes("netprofit");

    if (!hasPositionId && !(hasEntry && hasClosing)) return 0;

    if (hasPositionId) score += 0.35;
    if (hasEntry && hasClosing) score += 0.35;
    if (hasDirection) score += 0.15;
    if (hasNetProfit) score += 0.15;

    // MT-style exports use "Open Time"/"Close Time"/"Type" — penalize if
    // those show up instead, since that signals the MT shape, not cTrader.
    if (normalized.includes("opentime") || normalized.includes("closetime")) score -= 0.3;

    return Math.max(0, Math.min(1, score));
  },

  parse(csvText: string): ParseResult {
    const lines = splitLines(csvText);
    const issues: ParseIssue[] = [];

    if (lines.length === 0) {
      return {
        broker: "ctrader",
        brokerDisplayName: "cTrader (Pepperstone & others)",
        trades: [],
        issues: [{ row: 0, message: "File is empty." }],
        skippedRows: 0,
        totalDataRows: 0,
      };
    }

    const delimiter = detectDelimiter(lines[0]);
    const headerRow = splitCsvLine(lines[0], delimiter);
    const cols = mapHeaderAliases(headerRow, ALIASES);

    const required: Array<keyof typeof ALIASES> = ["symbol", "side", "openTime", "openPrice"];
    const missing = required.filter((k) => cols[k] === undefined);
    if (missing.length > 0) {
      issues.push({
        row: 0,
        message: `cTrader parser could not find required column(s): ${missing.join(", ")}. Detected headers: ${headerRow.join(" | ")}`,
      });
      return {
        broker: "ctrader",
        brokerDisplayName: "cTrader (Pepperstone & others)",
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

      const side = normalizeSide(fields[cols.side]);
      const symbol = fields[cols.symbol];
      const openTime = parseBrokerTimestamp(fields[cols.openTime]);
      const openPrice = parseNumber(fields[cols.openPrice]);

      if (!side || !symbol || !openTime || openPrice === null) {
        issues.push({
          row: rowNum,
          message: "Skipped row: missing/unparseable symbol, direction, entry time, or entry price.",
          raw,
        });
        skipped++;
        return;
      }

      const commission = parseNumber(cols.commission !== undefined ? fields[cols.commission] : undefined) ?? 0;
      const swap = parseNumber(cols.swap !== undefined ? fields[cols.swap] : undefined) ?? 0;
      // cTrader reports "Net Profit" already inclusive of commission/swap; fall back to
      // "Gross Profit" only if net isn't present, so we don't double-count costs downstream.
      const netProfitReported = parseNumber(cols.profit !== undefined ? fields[cols.profit] : undefined);
      const grossProfit = parseNumber(cols.grossProfit !== undefined ? fields[cols.grossProfit] : undefined);
      const profit = netProfitReported ?? grossProfit ?? 0;

      trades.push({
        id: (cols.id !== undefined ? fields[cols.id] : undefined) || `ctrader-row-${rowNum}`,
        broker: "ctrader",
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
        // Net Profit from cTrader already includes commission/swap — store the reported
        // figure as `profit` and keep netProfit consistent with that (don't add them twice).
        profit: netProfitReported !== null ? profit - commission - swap : profit,
        netProfit: profit,
        balanceAfter: parseNumber(cols.balance !== undefined ? fields[cols.balance] : undefined),
        comment: (cols.comment !== undefined ? fields[cols.comment] : undefined) || null,
        raw,
      });
    });

    return {
      broker: "ctrader",
      brokerDisplayName: "cTrader (Pepperstone & others)",
      trades,
      issues,
      skippedRows: skipped,
      totalDataRows: dataLines.length,
    };
  },
};
