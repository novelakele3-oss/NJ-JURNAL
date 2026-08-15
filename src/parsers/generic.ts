/**
 * generic.ts
 * -----------------------------------------------------------------------
 * Fallback parser. Used ONLY when no broker-specific parser claims the
 * file. It never silently pretends to be authoritative — every result
 * carries an issue flagging that broker-specific parsing was not applied,
 * so the UI/analysis layer can warn the user instead of trusting the
 * numbers blindly.
 *
 * This is intentionally best-effort: it looks for common column-name
 * patterns and maps what it can, skipping what it can't.
 * -----------------------------------------------------------------------
 */
import {
  detectDelimiter,
  mapHeaderAliases,
  parseBrokerTimestamp,
  parseNumber,
  splitCsvLine,
  splitLines,
} from "../csvUtils";
import type { BrokerParser, NormalizedTrade, ParseIssue, ParseResult, TradeSide } from "../types";

const ALIASES: Record<string, string[]> = {
  id: ["ticket", "order", "orderid", "deal", "dealid", "id", "positionid", "position"],
  symbol: ["symbol", "instrument", "pair", "market"],
  side: ["type", "side", "direction", "action"],
  volume: ["volume", "size", "lots", "lotsize", "quantity", "qty"],
  openTime: ["opentime", "timeopen", "entrytime", "time", "date"],
  closeTime: ["closetime", "timeclose", "exittime"],
  openPrice: ["openprice", "priceopen", "entryprice", "price"],
  closePrice: ["closeprice", "priceclose", "exitprice"],
  stopLoss: ["sl", "stoploss"],
  takeProfit: ["tp", "takeprofit"],
  commission: ["commission", "fee", "fees"],
  swap: ["swap", "rollover"],
  profit: ["profit", "pnl", "pl", "netprofit", "grossprofit"],
  balance: ["balance"],
  comment: ["comment", "notes", "remark"],
};

function normalizeSide(raw: string | undefined): TradeSide {
  const v = (raw ?? "").trim().toLowerCase();
  if (v.startsWith("s") || v.includes("sell")) return "sell";
  return "buy";
}

export const genericParser: BrokerParser = {
  id: "generic",
  displayName: "Generic CSV (unverified format)",

  detect(): number {
    // Never wins detection on its own merit — callers should treat this
    // as the explicit fallback after every broker-specific parser scores 0.
    return 0;
  },

  parse(csvText: string): ParseResult {
    const lines = splitLines(csvText);
    const issues: ParseIssue[] = [];

    if (lines.length === 0) {
      return {
        broker: "generic",
        brokerDisplayName: "Generic CSV (unverified format)",
        trades: [],
        issues: [{ row: 0, message: "File is empty." }],
        skippedRows: 0,
        totalDataRows: 0,
      };
    }

    const delimiter = detectDelimiter(lines[0]);
    const headerRow = splitCsvLine(lines[0], delimiter);
    const cols = mapHeaderAliases(headerRow, ALIASES);

    issues.push({
      row: 0,
      message:
        "No broker-specific parser recognized this file's format. Falling back to best-effort generic parsing — please verify the imported numbers, or select the correct broker manually if this is a known format.",
    });

    if (cols.symbol === undefined || cols.openTime === undefined) {
      issues.push({
        row: 0,
        message:
          "Could not find recognizable 'Symbol' and 'Open Time' columns — this file may not be trade data.",
      });
    }

    const dataLines = lines.slice(1);
    const trades: NormalizedTrade[] = [];
    let skipped = 0;

    dataLines.forEach((line, i) => {
      const rowNum = i + 2;
      const fields = splitCsvLine(line, delimiter);
      const raw: Record<string, string> = {};
      headerRow.forEach((h, idx) => (raw[h] = fields[idx] ?? ""));

      const symbol = cols.symbol !== undefined ? fields[cols.symbol] : undefined;
      const openTime = parseBrokerTimestamp(cols.openTime !== undefined ? fields[cols.openTime] : undefined);

      if (!symbol || !openTime) {
        skipped++;
        return;
      }

      const openPrice = parseNumber(cols.openPrice !== undefined ? fields[cols.openPrice] : undefined) ?? 0;
      const profit = parseNumber(cols.profit !== undefined ? fields[cols.profit] : undefined) ?? 0;
      const commission = parseNumber(cols.commission !== undefined ? fields[cols.commission] : undefined) ?? 0;
      const swap = parseNumber(cols.swap !== undefined ? fields[cols.swap] : undefined) ?? 0;

      trades.push({
        id: (cols.id !== undefined ? fields[cols.id] : undefined) || `generic-row-${rowNum}`,
        broker: "generic",
        symbol,
        side: normalizeSide(cols.side !== undefined ? fields[cols.side] : undefined),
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
      broker: "generic",
      brokerDisplayName: "Generic CSV (unverified format)",
      trades,
      issues,
      skippedRows: skipped,
      totalDataRows: dataLines.length,
    };
  },
};
