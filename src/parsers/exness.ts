/**
 * exness.ts
 * -----------------------------------------------------------------------
 * Exness-specific CSV parser.
 *
 * Exness order history can be exported two ways, and this parser targets
 * the "Positions" layout, which is what both produce for closed trades:
 *
 *   1. Personal Area -> Trading -> History of orders -> "Download CSV"
 *   2. MT4/MT5 terminal -> Account History (right-click -> export)
 *
 * Typical header (column names/order can shift slightly between account
 * types and MT4 vs MT5, which is why we match by alias, not fixed index):
 *
 *   Open Time, Ticket/Order, Symbol, Type, Volume, Open Price, S/L, T/P,
 *   Close Time, Close Price, Commission, Swap, Profit[, Balance]
 *
 * IMPORTANT — please verify against a real export:
 * I built this from Exness's public help-center documentation of what
 * the order history contains, not a verified byte-for-byte sample file.
 * If your actual export's headers differ, send one real export (you can
 * blank out account numbers/prices) and I'll tighten the alias table and
 * detect() heuristic below to match exactly — the rest of the system
 * (registry, types, analysis) will not need to change.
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

// Canonical field -> accepted header spellings seen across Exness PA / MT4 / MT5 exports.
const ALIASES: Record<string, string[]> = {
  id: ["ticket", "order", "orderid", "position", "positionid", "#"],
  openTime: ["opentime", "time", "openhtime"],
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

// Row "type" values that are account transactions, not trades — must be
// excluded rather than mis-imported as zero-price trades.
const NON_TRADE_TYPES = new Set(["balance", "credit", "deposit", "withdrawal", "correction"]);

function normalizeSide(raw: string | undefined): TradeSide | null {
  const v = (raw ?? "").trim().toLowerCase();
  if (v === "buy" || v.startsWith("buy")) return "buy";
  if (v === "sell" || v.startsWith("sell")) return "sell";
  return null;
}

export const exnessParser: BrokerParser = {
  id: "exness",
  displayName: "Exness",

  detect(headerRow, sampleDataLines): number {
    const normalized = headerRow.map(normalizeHeader);
    let score = 0;

    const must = ["symbol", "type", "volume"].map(normalizeHeader);
    const openTimeVariants = ["opentime", "time"];
    const hasOpenTime = normalized.some((h) => openTimeVariants.includes(h));
    const hasAllMust = must.every((m) => normalized.includes(m));
    const hasSlTp = normalized.includes("s/l") && normalized.includes("t/p");
    const hasCloseFields = normalized.includes("closetime") && normalized.includes("closeprice");
    const hasSwapCommission = normalized.includes("swap") && normalized.includes("commission");

    if (!hasAllMust || !hasOpenTime) return 0;

    score += 0.4; // core columns present
    if (hasSlTp) score += 0.2; // Exness/MT-style positions report includes S/L, T/P columns
    if (hasCloseFields) score += 0.15;
    if (hasSwapCommission) score += 0.15;

    // Distinguish from FTMO's Deals-style export, which has "Direction" (in/out)
    // and "Deal" columns instead of a single Type=buy/sell per closed position.
    if (normalized.includes("direction") || normalized.includes("deal")) score -= 0.5;

    // Exness "Type" values for trades are plain buy/sell (no "buy limit" etc. once filled/closed).
    const delimiter = ",";
    const sampleTypeValues = sampleDataLines
      .slice(0, 5)
      .map((l) => splitCsvLine(l, delimiter))
      .map((f) => f[normalized.indexOf("type")])
      .filter(Boolean);
    if (sampleTypeValues.some((v) => /^(buy|sell)$/i.test((v ?? "").trim()))) {
      score += 0.1;
    }

    return Math.max(0, Math.min(1, score));
  },

  parse(csvText: string): ParseResult {
    const lines = splitLines(csvText);
    const issues: ParseIssue[] = [];

    if (lines.length === 0) {
      return {
        broker: "exness",
        brokerDisplayName: "Exness",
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
        message: `Exness parser could not find required column(s): ${missing.join(", ")}. Detected headers: ${headerRow.join(" | ")}`,
      });
      return {
        broker: "exness",
        brokerDisplayName: "Exness",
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

      const typeRaw = fields[cols.side];
      if (NON_TRADE_TYPES.has((typeRaw ?? "").trim().toLowerCase())) {
        skipped++; // deposit/withdrawal/balance row, not a trade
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
        id: (cols.id !== undefined ? fields[cols.id] : undefined) || `exness-row-${rowNum}`,
        broker: "exness",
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
      broker: "exness",
      brokerDisplayName: "Exness",
      trades,
      issues,
      skippedRows: skipped,
      totalDataRows: dataLines.length,
    };
  },
};
