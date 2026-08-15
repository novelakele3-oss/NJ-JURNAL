/**
 * index.ts — public entry point for the CSV import/analysis system.
 *
 * Usage:
 *   import { importCsv, computeStats, listSupportedBrokers } from "./csv-system/src";
 *
 *   const result = importCsv(fileText);                    // auto-detect broker
 *   const result = importCsv(fileText, { brokerId: "ftmo" }); // explicit override
 *   const stats  = computeStats(result.trades);
 */
export { importCsv, detectParser, listSupportedBrokers, PARSERS } from "./registry";
export type { ImportOptions, ImportOutcome, DetectionResult, DetectionCandidate } from "./registry";
export { computeStats } from "./analysis";
export type { TradeStats } from "./analysis";
export type { BrokerParser, NormalizedTrade, ParseResult, ParseIssue, TradeSide } from "./types";
export { importCsvFile } from "./fileImport";
export type { FileImportResult } from "./fileImport";
