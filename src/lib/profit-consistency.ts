/**
 * Profit-consistency rule checking.
 *
 * Many prop firms (FTMO, MFF, and others) require that no single winning trade — or in some
 * variants, no single winning day — account for an outsized share of an account's total profit.
 * The two thresholds seen most often in the wild are 30% and 50%: if one trade produced more
 * than that share of the account's total P&L, the account fails the consistency check even if
 * every other objective (profit target, drawdown, etc.) was met.
 *
 * This module is pure and framework-agnostic — it only needs an array of trades with an `id`
 * and a `profit`, so it works against `Trade[]`, `DerivedTrade[]`, or any per-account subset of
 * either, scoped to exactly one account's total P&L.
 */

export type ConsistencyThreshold = 30 | 50;

/** Minimal trade shape the checker needs — anything with an id and a profit will do. */
export type ConsistencyInputTrade = {
  id: string;
  profit: number;
  symbol?: string;
};

export type ConsistencyTradeShare = {
  id: string;
  symbol?: string;
  profit: number;
  /** This trade's profit as a percentage of the account's total P&L (0–100+). */
  pctOfTotal: number;
};

export type ConsistencyCheck = {
  threshold: ConsistencyThreshold;
  /** Sum of profit across every trade passed in (wins and losses net). */
  totalPnl: number;
  /** True when no single winning trade exceeds the threshold, or the account isn't net profitable. */
  passed: boolean;
  /** The single largest winning trade by share of total P&L, if any. */
  largestWin: ConsistencyTradeShare | null;
  /** Every winning trade that individually breaches the threshold, largest first. */
  violations: ConsistencyTradeShare[];
};

/**
 * Checks a single account's closed trades against one profit-consistency threshold.
 *
 * Rule: for each winning trade, `profit / totalPnl` must not exceed `thresholdPct`. If the
 * account's total P&L is zero or negative, the rule is considered vacuously satisfied — a
 * consistency violation requires the account to actually be profitable overall.
 */
export function checkProfitConsistency(
  trades: ConsistencyInputTrade[],
  thresholdPct: ConsistencyThreshold = 30,
): ConsistencyCheck {
  const totalPnl = trades.reduce((sum, t) => sum + t.profit, 0);

  if (totalPnl <= 0) {
    return { threshold: thresholdPct, totalPnl, passed: true, largestWin: null, violations: [] };
  }

  const wins: ConsistencyTradeShare[] = trades
    .filter((t) => t.profit > 0)
    .map((t) => ({
      id: t.id,
      symbol: t.symbol,
      profit: t.profit,
      pctOfTotal: (t.profit / totalPnl) * 100,
    }))
    .sort((a, b) => b.pctOfTotal - a.pctOfTotal);

  const violations = wins.filter((w) => w.pctOfTotal > thresholdPct);

  return {
    threshold: thresholdPct,
    totalPnl,
    passed: violations.length === 0,
    largestWin: wins[0] ?? null,
    violations,
  };
}

export type ProfitConsistencyReport = {
  totalPnl: number;
  largestWin: ConsistencyTradeShare | null;
  /** Result under the common 30% single-trade rule. */
  thirtyPercent: ConsistencyCheck;
  /** Result under the more lenient 50% single-trade rule. */
  fiftyPercent: ConsistencyCheck;
  /** True only if the account passes both thresholds. */
  passed: boolean;
};

/**
 * Convenience wrapper that evaluates an account's trades against both the 30% and 50%
 * consistency thresholds in one pass — the two variants most prop firms actually enforce.
 */
export function evaluateProfitConsistency(trades: ConsistencyInputTrade[]): ProfitConsistencyReport {
  const thirtyPercent = checkProfitConsistency(trades, 30);
  const fiftyPercent = checkProfitConsistency(trades, 50);
  return {
    totalPnl: thirtyPercent.totalPnl,
    largestWin: thirtyPercent.largestWin,
    thirtyPercent,
    fiftyPercent,
    passed: thirtyPercent.passed && fiftyPercent.passed,
  };
}
