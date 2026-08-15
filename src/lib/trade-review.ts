import type { DerivedTrade } from "./trade";

export type ReviewGrade = "A" | "B" | "C" | "D" | "F";

export type TradeReview = {
  grade: ReviewGrade;
  score: number;
  verdict: string;
  strengths: string[];
  improvements: string[];
  plannedR: number | null;
};

const GRADE_COPY: Record<ReviewGrade, string> = {
  A: "Excellent execution",
  B: "Solid execution",
  C: "Mixed execution",
  D: "Weak execution",
  F: "Poor execution",
};

export function gradeLabel(g: ReviewGrade) {
  return GRADE_COPY[g];
}

export function reviewTrade(t: DerivedTrade): TradeReview {
  const strengths: string[] = [];
  const improvements: string[] = [];
  let score = 55;

  // Realized R multiple
  if (t.rMultiple !== null) {
    const r = t.rMultiple;
    if (r >= 2) {
      score += 25;
      strengths.push(`Captured ${r.toFixed(2)}R — the reward comfortably justified the risk taken.`);
    } else if (r >= 1) {
      score += 15;
      strengths.push(`Closed at ${r.toFixed(2)}R, a clean positive-expectancy result.`);
    } else if (r >= 0) {
      score += 2;
      improvements.push(`Only banked ${r.toFixed(2)}R — worth checking whether the exit was earlier than the setup called for.`);
    } else if (r >= -1) {
      score -= 8;
      improvements.push(`Loss stayed inside the planned ${Math.abs(r).toFixed(2)}R risk, which is disciplined — review whether the entry thesis itself was sound.`);
    } else {
      score -= 25;
      improvements.push(`Loss ran to ${r.toFixed(2)}R, beyond the planned stop — the stop may have been widened or skipped mid-trade.`);
    }
  } else {
    score -= 5;
    improvements.push("No stop loss was recorded, so risk can't be measured in R — set one next time to track edge properly.");
  }

  // Planned reward:risk from SL/TP distance
  let plannedR: number | null = null;
  if (t.sl && t.tp && t.openPrice) {
    const risk = Math.abs(t.openPrice - t.sl);
    const reward = Math.abs(t.tp - t.openPrice);
    if (risk > 0) plannedR = reward / risk;
  }
  if (plannedR !== null) {
    if (plannedR >= 2) {
      score += 5;
      strengths.push(`Planned reward-to-risk was ${plannedR.toFixed(1)}:1 — a favorable setup before the trade even played out.`);
    } else if (plannedR < 1) {
      score -= 5;
      improvements.push(`Planned reward-to-risk was only ${plannedR.toFixed(1)}:1 — a setup like this needs a high win rate to stay profitable.`);
    }
  }

  // Rules
  if (t.rulesFollowed === true) {
    score += 10;
    strengths.push("Followed the trading plan and rules on this trade.");
  } else if (t.rulesFollowed === false) {
    score -= 22;
    improvements.push("Rules were broken on this trade — this is the single biggest lever for long-run consistency.");
  }

  // Emotion at entry
  if (t.emotion) {
    if (t.emotion === "calm" || t.emotion === "confident") {
      score += 6;
      strengths.push(`Entered from a ${t.emotion} state of mind, which supports clean execution.`);
    } else if (t.emotion === "fomo" || t.emotion === "revenge" || t.emotion === "greedy") {
      score -= 15;
      improvements.push(`Entered feeling ${t.emotion} — trades taken from this state tend to erode edge over time.`);
    } else {
      improvements.push(`Entered feeling ${t.emotion} — worth flagging if this state keeps recurring before entries.`);
    }
  }

  // Self-rating
  if (t.rating !== undefined) {
    if (t.rating >= 4) {
      score += 6;
      strengths.push(`Self-graded execution ${t.rating}/5 — worth noting what made this one feel repeatable.`);
    } else if (t.rating <= 2) {
      score -= 8;
      improvements.push(`Self-graded execution ${t.rating}/5 — revisit what felt off in the process, separate from the outcome.`);
    }
  }

  // Very short hold on a directional trade
  if (t.holdingMinutes > 0 && t.holdingMinutes < 3 && Math.abs(t.pips) > 0.5) {
    improvements.push("Position was held for under 3 minutes — worth confirming this was a planned scalp rather than an impulsive in-and-out.");
  }

  score = Math.max(0, Math.min(100, score));
  const grade: ReviewGrade = score >= 85 ? "A" : score >= 70 ? "B" : score >= 55 ? "C" : score >= 35 ? "D" : "F";

  if (strengths.length === 0) {
    strengths.push("The trade was logged with enough detail to review — that habit compounds over time.");
  }
  if (improvements.length === 0) {
    improvements.push("No major process issues detected here — keep executing this setup the same way.");
  }

  let verdict: string;
  if (t.isWin && t.rulesFollowed === false) {
    verdict = "A winning trade, but one built on broken rules — profitable in isolation, risky as a habit.";
  } else if (t.isWin) {
    verdict = "A clean, process-aligned winner worth repeating.";
  } else if (t.rulesFollowed === false) {
    verdict = "A losing trade compounded by broken rules — the process failure matters more than the loss itself.";
  } else {
    verdict = "A loss taken inside the plan — an acceptable cost of doing business if the setup was genuinely valid.";
  }

  return {
    grade,
    score,
    verdict,
    strengths: strengths.slice(0, 4),
    improvements: improvements.slice(0, 4),
    plannedR,
  };
}
