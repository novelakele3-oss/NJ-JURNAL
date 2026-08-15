import { assetClassOf, derive, type AssetClass, type DerivedTrade, type Trade } from "./trade";

export type Bucket = {
  key: string;
  profit: number;
  count: number;
  wins: number;
  winRate: number;
  pips: number;
};

const bucketize = (trades: DerivedTrade[], keyOf: (t: DerivedTrade) => string): Bucket[] => {
  const map = new Map<string, Bucket>();
  for (const t of trades) {
    const key = keyOf(t);
    const b = map.get(key) ?? { key, profit: 0, count: 0, wins: 0, winRate: 0, pips: 0 };
    b.profit += t.profit;
    b.count += 1;
    b.wins += t.isWin ? 1 : 0;
    b.pips += t.pips;
    map.set(key, b);
  }
  return [...map.values()].map((b) => ({ ...b, winRate: b.count ? (b.wins / b.count) * 100 : 0 }));
};

const std = (xs: number[]) => {
  if (xs.length < 2) return 0;
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1));
};

const clamp01 = (n: number) => Math.max(0, Math.min(100, n));

const DURATION_BINS = [
  { key: "<5m", max: 5 },
  { key: "5-15m", max: 15 },
  { key: "15-30m", max: 30 },
  { key: "30-60m", max: 60 },
  { key: "1-4h", max: 240 },
  { key: "4-24h", max: 1440 },
  { key: "1-3d", max: 4320 },
  { key: ">3d", max: Infinity },
];

export type AssetClassBucket = { key: AssetClass; count: number; profit: number };

const ASSET_CLASS_ORDER: AssetClass[] = ["Stocks", "Crypto", "Forex", "Options", "Futures"];

/** Groups closed trades by inferred asset class, keeping only classes that actually occur, in a fixed display order. */
export function assetClassBreakdown(trades: DerivedTrade[]): AssetClassBucket[] {
  const map = new Map<AssetClass, AssetClassBucket>();
  for (const t of trades) {
    const key = assetClassOf(t.symbol);
    const cur = map.get(key) ?? { key, count: 0, profit: 0 };
    cur.count += 1;
    cur.profit += t.profit;
    map.set(key, cur);
  }
  return ASSET_CLASS_ORDER.filter((k) => map.has(k)).map((k) => map.get(k)!);
}

export const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function analyze(rawTrades: Trade[], accountSize = 10000) {
  const trades = rawTrades
    .map(derive)
    .sort((a, b) => a.closeTime.localeCompare(b.closeTime));

  const wins = trades.filter((t) => t.isWin);
  const losses = trades.filter((t) => !t.isWin);
  const grossWin = wins.reduce((s, t) => s + t.profit, 0);
  const grossLoss = Math.abs(losses.reduce((s, t) => s + t.profit, 0));
  const totalProfit = grossWin - grossLoss;
  const winRate = trades.length ? (wins.length / trades.length) * 100 : 0;
  const avgWin = wins.length ? grossWin / wins.length : 0;
  const avgLoss = losses.length ? grossLoss / losses.length : 0;
  const profitFactor = grossLoss ? grossWin / grossLoss : grossWin > 0 ? Infinity : 0;
  const payoff = avgLoss ? avgWin / avgLoss : 0;
  const expectancy = trades.length ? totalProfit / trades.length : 0;

  // Streaks
  let maxWinStreak = 0, maxLossStreak = 0, cw = 0, cl = 0, currentStreak = 0;
  for (const t of trades) {
    if (t.isWin) { cw++; cl = 0; maxWinStreak = Math.max(maxWinStreak, cw); currentStreak = currentStreak >= 0 ? currentStreak + 1 : 1; }
    else { cl++; cw = 0; maxLossStreak = Math.max(maxLossStreak, cl); currentStreak = currentStreak <= 0 ? currentStreak - 1 : -1; }
  }

  // Equity curve + drawdown
  let equity = accountSize;
  let peak = accountSize;
  let maxDD = 0;
  const equityCurve = trades.map((t, i) => {
    equity += t.profit;
    peak = Math.max(peak, equity);
    const dd = peak - equity;
    maxDD = Math.max(maxDD, dd);
    return {
      index: i + 1,
      date: t.date,
      equity: Number(equity.toFixed(2)),
      drawdown: Number((-(dd / (peak || 1)) * 100).toFixed(2)),
    };
  });
  const maxDrawdownPct = peak > 0 ? (maxDD / peak) * 100 : 0;

  // Daily
  const dayBuckets = bucketize(trades, (t) => t.date).sort((a, b) => a.key.localeCompare(b.key));
  let dcum = 0;
  const dailyPnL = dayBuckets.map((d) => {
    dcum += d.profit;
    return { date: d.key, profit: Number(d.profit.toFixed(2)), cumulative: Number(dcum.toFixed(2)), count: d.count };
  });
  const winningDays = dayBuckets.filter((d) => d.profit > 0).length;
  const bestDay = [...dayBuckets].sort((a, b) => b.profit - a.profit)[0];
  const worstDay = [...dayBuckets].sort((a, b) => a.profit - b.profit)[0];

  // Returns based ratios (per-trade R of account)
  const returns = trades.map((t) => (t.profit / accountSize) * 100);
  const sd = std(returns);
  const meanRet = returns.length ? returns.reduce((a, b) => a + b, 0) / returns.length : 0;
  const downside = std(returns.filter((r) => r < 0));
  const sharpe = sd ? (meanRet / sd) * Math.sqrt(Math.max(trades.length, 1)) : 0;
  const sortino = downside ? (meanRet / downside) * Math.sqrt(Math.max(trades.length, 1)) : 0;

  // R multiples
  const rTrades = trades.filter((t) => t.rMultiple !== null);
  const avgR = rTrades.length ? rTrades.reduce((s, t) => s + (t.rMultiple ?? 0), 0) / rTrades.length : 0;
  const rBins = [
    { key: "≤ -2R", min: -Infinity, max: -2 },
    { key: "-2R..-1R", min: -2, max: -1 },
    { key: "-1R..0", min: -1, max: 0 },
    { key: "0..1R", min: 0, max: 1 },
    { key: "1R..2R", min: 1, max: 2 },
    { key: "2R..3R", min: 2, max: 3 },
    { key: "≥ 3R", min: 3, max: Infinity },
  ].map((b) => ({
    key: b.key,
    count: rTrades.filter((t) => (t.rMultiple as number) > b.min && (t.rMultiple as number) <= b.max).length,
  }));

  const disciplined = trades.filter((t) => t.rulesFollowed === true);
  const undisciplined = trades.filter((t) => t.rulesFollowed === false);
  const disciplineRate = disciplined.length + undisciplined.length
    ? (disciplined.length / (disciplined.length + undisciplined.length)) * 100
    : null;

  // Hold-time distribution
  const byDuration = DURATION_BINS.map((bin, i) => {
    const inBin = trades.filter((t) => t.holdingMinutes <= bin.max && t.holdingMinutes > (DURATION_BINS[i - 1]?.max ?? -1));
    const w = inBin.filter((t) => t.isWin).length;
    return {
      key: bin.key,
      count: inBin.length,
      profit: Number(inBin.reduce((s, t) => s + t.profit, 0).toFixed(2)),
      wins: w,
      winRate: inBin.length ? (w / inBin.length) * 100 : 0,
      pips: inBin.reduce((s, t) => s + t.pips, 0),
    };
  }).filter((b) => b.count > 0);
  const avgWinDuration = wins.length ? wins.reduce((s, t) => s + t.holdingMinutes, 0) / wins.length : 0;
  const avgLossDuration = losses.length ? losses.reduce((s, t) => s + t.holdingMinutes, 0) / losses.length : 0;

  // Composite "Edge Score" — six components blended into a single 0-100 read on trading quality.
  const recoveryFactor = maxDD > 0 ? totalProfit / maxDD : totalProfit > 0 ? 4 : 0;
  const bestDayShare = totalProfit > 0 && bestDay ? (bestDay.profit / totalProfit) * 100 : 0;
  const edgeScoreComponents = [
    { key: "winRate", label: "Win rate", score: Math.round(clamp01(winRate)), display: pct(winRate, 0) },
    { key: "profitFactor", label: "Profit factor", score: Math.round(clamp01(profitFactor === Infinity ? 100 : (profitFactor / 2) * 100)), display: profitFactor === Infinity ? "∞" : profitFactor.toFixed(2) },
    { key: "payoff", label: "Win/loss ratio", score: Math.round(clamp01((payoff / 2) * 100)), display: payoff.toFixed(2) },
    { key: "drawdown", label: "Drawdown control", score: Math.round(clamp01(100 - maxDrawdownPct * 4)), display: pct(maxDrawdownPct, 1) },
    { key: "recovery", label: "Recovery factor", score: Math.round(clamp01((recoveryFactor / 4) * 100)), display: recoveryFactor.toFixed(2) },
    { key: "consistency", label: "Consistency", score: Math.round(totalProfit > 0 ? clamp01(100 - bestDayShare) : 0), display: bestDay ? pct(100 - bestDayShare, 0) : "—" },
  ];
  const edgeScore = trades.length
    ? Math.round(edgeScoreComponents.reduce((s, c) => s + c.score, 0) / edgeScoreComponents.length)
    : 0;

  return {
    trades,
    totalTrades: trades.length,
    totalWins: wins.length,
    totalLosses: losses.length,
    totalProfit,
    grossWin,
    grossLoss,
    winRate,
    avgWin,
    avgLoss,
    profitFactor,
    payoff,
    expectancy,
    maxWinStreak,
    maxLossStreak,
    currentStreak,
    maxDrawdown: maxDD,
    maxDrawdownPct,
    accountYield: (totalProfit / accountSize) * 100,
    equity,
    equityCurve,
    dailyPnL,
    activeDays: dayBuckets.length,
    winningDays,
    dayWinRate: dayBuckets.length ? (winningDays / dayBuckets.length) * 100 : 0,
    bestDay,
    worstDay,
    avgHolding: trades.length ? trades.reduce((s, t) => s + t.holdingMinutes, 0) / trades.length : 0,
    totalPips: trades.reduce((s, t) => s + t.pips, 0),
    totalLots: trades.reduce((s, t) => s + t.lots, 0),
    sharpe,
    sortino,
    avgR,
    rBins,
    rCoverage: trades.length ? (rTrades.length / trades.length) * 100 : 0,
    byPair: bucketize(trades, (t) => t.symbol).sort((a, b) => b.profit - a.profit),
    bySession: bucketize(trades, (t) => t.session).sort((a, b) => b.profit - a.profit),
    byWeekday: bucketize(trades, (t) => WEEKDAYS[t.weekday]),
    byHour: bucketize(trades, (t) => String(t.hour).padStart(2, "0") + ":00").sort((a, b) => a.key.localeCompare(b.key)),
    byStrategy: bucketize(trades.filter((t) => t.strategy), (t) => t.strategy as string).sort((a, b) => b.profit - a.profit),
    byEmotion: bucketize(trades.filter((t) => t.emotion), (t) => t.emotion as string).sort((a, b) => b.profit - a.profit),
    byTag: bucketize(
      trades.flatMap((t) => t.tags.map((tag) => ({ ...t, tags: [tag] }))),
      (t) => t.tags[0],
    ).sort((a, b) => b.profit - a.profit),
    byDuration,
    avgWinDuration,
    avgLossDuration,
    recoveryFactor,
    edgeScore,
    edgeScoreComponents,
    disciplineRate,
    disciplinedPnl: disciplined.reduce((s, t) => s + t.profit, 0),
    undisciplinedPnl: undisciplined.reduce((s, t) => s + t.profit, 0),
  };
}

export type Analytics = ReturnType<typeof analyze>;

export type ChallengeConfig = {
  enabled: boolean;
  /** Prop firm running the evaluation, e.g. "FTMO". Optional — broker accounts may leave this blank. */
  propFirm?: string;
  /** Free-text name of the challenge/evaluation product, e.g. "Standard Challenge". */
  challengeName?: string;
  phase: string;
  /** Starting balance for this challenge — usually mirrors `profile.accountSize`, but can be tracked separately. */
  startingBalance?: number;
  profitTargetPct: number;
  dailyLossPct: number;
  maxDrawdownPct: number;
  minTradingDays: number;
  /** ISO date (yyyy-mm-dd) the challenge window opened. Empty string = not set. */
  startDate?: string;
  /** ISO date (yyyy-mm-dd) the challenge window closes. Empty string = not set. */
  endDate?: string;
};

export function evaluateChallenge(a: Analytics, cfg: ChallengeConfig, accountSize: number) {
  const target = (cfg.profitTargetPct / 100) * accountSize;
  const dailyLimit = (cfg.dailyLossPct / 100) * accountSize;
  const ddLimit = (cfg.maxDrawdownPct / 100) * accountSize;
  const worstDayLoss = Math.min(0, ...a.dailyPnL.map((d) => d.profit));
  const breaches: string[] = [];
  if (Math.abs(worstDayLoss) > dailyLimit) breaches.push("Daily loss limit breached");
  if (a.maxDrawdown > ddLimit) breaches.push("Max drawdown breached");

  return {
    target,
    progressPct: target ? Math.max(0, Math.min(100, (a.totalProfit / target) * 100)) : 0,
    remaining: Math.max(0, target - a.totalProfit),
    dailyLimit,
    worstDayLoss,
    dailyUsedPct: dailyLimit ? Math.min(100, (Math.abs(worstDayLoss) / dailyLimit) * 100) : 0,
    ddLimit,
    ddUsedPct: ddLimit ? Math.min(100, (a.maxDrawdown / ddLimit) * 100) : 0,
    daysDone: a.activeDays,
    daysRequired: cfg.minTradingDays,
    daysPct: cfg.minTradingDays ? Math.min(100, (a.activeDays / cfg.minTradingDays) * 100) : 100,
    breaches,
    passed:
      a.totalProfit >= target && a.activeDays >= cfg.minTradingDays && breaches.length === 0,
  };
}

/* ── Formatting helpers ─────────────────────────────────── */
export const money = (n: number, currency = "USD") =>
  new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 2 }).format(n || 0);

export const signed = (n: number) => `${n >= 0 ? "+" : ""}${money(n)}`;

export const pct = (n: number, d = 1) => `${(n ?? 0).toFixed(d)}%`;

export const duration = (mins: number) => {
  if (!mins || mins < 1) return "<1m";
  const h = Math.floor(mins / 60);
  const m = Math.round(mins % 60);
  if (h >= 24) return `${Math.floor(h / 24)}d ${h % 24}h`;
  return h ? `${h}h ${m}m` : `${m}m`;
};
