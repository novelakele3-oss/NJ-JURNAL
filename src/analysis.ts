/**
 * analysis.ts
 * -----------------------------------------------------------------------
 * Analysis operates only on NormalizedTrade[] — it never touches broker
 * CSV formats directly. This is what makes the split correct: analysis
 * code is broker-agnostic by construction, not by convention.
 * -----------------------------------------------------------------------
 */
import type { NormalizedTrade } from "./types";

export interface TradeStats {
  totalTrades: number;
  wins: number;
  losses: number;
  breakeven: number;
  winRate: number; // 0-1, excludes breakeven from denominator
  totalNetProfit: number;
  totalCommission: number;
  totalSwap: number;
  avgWin: number;
  avgLoss: number;
  profitFactor: number | null; // grossWin / grossLoss, null if no losses
  bySymbol: Record<string, { trades: number; netProfit: number }>;
}

export function computeStats(trades: NormalizedTrade[]): TradeStats {
  const closed = trades.filter((t) => t.closeTime !== null);

  let wins = 0;
  let losses = 0;
  let breakeven = 0;
  let grossWin = 0;
  let grossLoss = 0; // stored positive
  let totalNetProfit = 0;
  let totalCommission = 0;
  let totalSwap = 0;
  const bySymbol: Record<string, { trades: number; netProfit: number }> = {};

  for (const t of closed) {
    totalNetProfit += t.netProfit;
    totalCommission += t.commission;
    totalSwap += t.swap;

    if (t.netProfit > 0) {
      wins++;
      grossWin += t.netProfit;
    } else if (t.netProfit < 0) {
      losses++;
      grossLoss += Math.abs(t.netProfit);
    } else {
      breakeven++;
    }

    const bucket = bySymbol[t.symbol] ?? { trades: 0, netProfit: 0 };
    bucket.trades++;
    bucket.netProfit += t.netProfit;
    bySymbol[t.symbol] = bucket;
  }

  const decided = wins + losses;

  return {
    totalTrades: closed.length,
    wins,
    losses,
    breakeven,
    winRate: decided > 0 ? wins / decided : 0,
    totalNetProfit,
    totalCommission,
    totalSwap,
    avgWin: wins > 0 ? grossWin / wins : 0,
    avgLoss: losses > 0 ? grossLoss / losses : 0,
    profitFactor: grossLoss > 0 ? grossWin / grossLoss : null,
    bySymbol,
  };
}
