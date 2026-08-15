/**
 * types.ts
 * -----------------------------------------------------------------------
 * Shared contract every broker/prop-firm parser implements. This is the
 * seam that makes the system pluggable: adding a new broker means adding
 * one file that implements BrokerParser — nothing else in the app changes.
 * -----------------------------------------------------------------------
 */

export type TradeSide = "buy" | "sell";

export interface NormalizedTrade {
  /** Stable identifier for dedup (broker's ticket/order/deal/position id). */
  id: string;
  /** Which parser produced this trade, e.g. "exness", "ftmo". */
  broker: string;
  symbol: string;
  side: TradeSide;
  /** Lot size. */
  volume: number;
  /** ISO 8601 UTC. */
  openTime: string;
  /** ISO 8601 UTC, or null if the position is still open. */
  closeTime: string | null;
  openPrice: number;
  closePrice: number | null;
  stopLoss: number | null;
  takeProfit: number | null;
  /** Commission charged (typically negative or zero). */
  commission: number;
  /** Swap/rollover charged (can be positive or negative). */
  swap: number;
  /** Raw P/L as reported by the broker for this trade (excludes commission/swap unless the broker bundles it). */
  profit: number;
  /** profit + commission + swap — the actual bottom-line impact on the account. */
  netProfit: number;
  /** Account balance immediately after this trade closed, if the export provides it. */
  balanceAfter: number | null;
  comment: string | null;
  /** The original row, keyed by original header text — kept for debugging/audit, never displayed by default. */
  raw: Record<string, string>;
}

export interface ParseIssue {
  /** 1-indexed row number in the original file (header = row 1). */
  row: number;
  message: string;
  raw?: Record<string, string>;
}

export interface ParseResult {
  broker: string;
  brokerDisplayName: string;
  trades: NormalizedTrade[];
  issues: ParseIssue[];
  /** Rows that were present but intentionally not imported as trades (e.g. deposits/withdrawals). */
  skippedRows: number;
  totalDataRows: number;
}

export interface BrokerParser {
  /** Stable machine id, e.g. "exness". */
  id: string;
  /** Human-readable name shown in the UI, e.g. "Exness". */
  displayName: string;

  /**
   * Cheap, synchronous compatibility check. Returns a confidence score
   * from 0 (definitely not this broker) to 1 (definitely this broker).
   * Must NOT throw on malformed input.
   */
  detect(headerRow: string[], sampleDataLines: string[]): number;

  /**
   * Parses the full CSV text into normalized trades. Assumes detect()
   * (or an explicit user override) already selected this parser —
   * still must handle malformed/missing fields defensively and report
   * them via ParseResult.issues rather than throwing.
   */
  parse(csvText: string): ParseResult;
}

/** Thrown only for truly unparseable input (e.g. empty file) — everything else is reported via issues[]. */
export class CsvImportError extends Error {}
