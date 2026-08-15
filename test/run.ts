/**
 * test/run.ts
 * Quick smoke test / demo: runs the importer against the sample CSVs in
 * /samples and prints detection results, parsed trades, and stats.
 *
 * Run with: npm test
 */
import * as fs from "fs";
import * as path from "path";
import { importCsv, computeStats } from "../src/index";

const samplesDir = path.join(__dirname, "..", "..", "samples");
const files = [
  "exness_sample.csv",
  "ftmo_sample_deals.csv",
  "ftmo_sample_positions.csv",
  "ctrader_sample.csv",
  "ib_sample.csv",
];

for (const file of files) {
  const text = fs.readFileSync(path.join(samplesDir, file), "utf-8");
  const result = importCsv(text);

  console.log(`\n=== ${file} ===`);
  console.log("Detected broker:", result.broker, "| auto-detected:", result.autoDetected);
  console.log(
    "Candidate scores:",
    result.detectionCandidates.map((c) => `${c.brokerId}=${c.score.toFixed(2)}`).join(", ")
  );
  console.log(
    `Parsed ${result.trades.length} trade(s), skipped ${result.skippedRows}/${result.totalDataRows} row(s)`
  );
  if (result.issues.length > 0) {
    console.log("Issues:", result.issues.map((i) => `row ${i.row}: ${i.message}`).join("\n  "));
  }

  const stats = computeStats(result.trades);
  console.log(
    `Stats: winRate=${(stats.winRate * 100).toFixed(1)}% netProfit=${stats.totalNetProfit.toFixed(2)} profitFactor=${stats.profitFactor?.toFixed(2) ?? "n/a"}`
  );
}

console.log("\n--- Explicit override example (forcing ftmo on its own positions-style file) ---");
const positionsText = fs.readFileSync(path.join(samplesDir, "ftmo_sample_positions.csv"), "utf-8");
const forced = importCsv(positionsText, { brokerId: "ftmo" });
console.log("broker:", forced.broker, "trades:", forced.trades.length);
