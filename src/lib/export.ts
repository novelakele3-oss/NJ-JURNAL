import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { WEEKDAYS, money, pct, signed, type Analytics } from "./analytics";
import { tradesToCSV, type DerivedTrade, type Trade } from "./trade";
import type { JournalEntry, Profile, State } from "./store";

/* ── Last-export tracking (for the Data & Backup overview) ─────────────
 * Purely local bookkeeping — records that *some* export just happened so
 * the Data overview card can show "Last export: 2h ago" without a backend.
 * Every export function below calls `recordExport` right before it hands
 * the file to the browser. */

const LAST_EXPORT_KEY = "njp_last_export_v1";

export type LastExportInfo = { at: string; label: string };

function recordExport(label: string) {
  try {
    localStorage.setItem(LAST_EXPORT_KEY, JSON.stringify({ at: new Date().toISOString(), label }));
  } catch {
    /* storage unavailable — non-critical */
  }
}

export function getLastExport(): LastExportInfo | null {
  try {
    const raw = localStorage.getItem(LAST_EXPORT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (typeof parsed?.at !== "string" || typeof parsed?.label !== "string") return null;
    return parsed;
  } catch {
    return null;
  }
}

/* ── Shared report theme ────────────────────────────────────────────── */

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN = 42;
const CONTENT_TOP = 112;

type RGB = [number, number, number];

const C = {
  bg: [16, 17, 21] as RGB,
  panel: [27, 29, 35] as RGB,
  panel2: [34, 36, 43] as RGB,
  border: [56, 59, 68] as RGB,
  text: [235, 236, 240] as RGB,
  muted: [153, 156, 167] as RGB,
  gold: [214, 178, 110] as RGB,
  profit: [110, 209, 161] as RGB,
  loss: [232, 124, 113] as RGB,
};

function stamp() {
  return new Date().toISOString().slice(0, 10);
}

function fmtGenerated() {
  return new Date().toLocaleString("en-US", {
    month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit",
  });
}

function paintBg(doc: jsPDF) {
  doc.setFillColor(...C.bg);
  doc.rect(0, 0, PAGE_W, PAGE_H, "F");
}

function drawHeader(doc: jsPDF, opts: { eyebrow: string; title: string; subtitle?: string }) {
  paintBg(doc);

  doc.setFillColor(...C.gold);
  doc.rect(0, 0, PAGE_W, 3, "F");

  doc.setFillColor(...C.panel2);
  doc.roundedRect(MARGIN, 34, 30, 30, 7, 7, "F");
  doc.setDrawColor(...C.gold);
  doc.setLineWidth(0.6);
  doc.roundedRect(MARGIN, 34, 30, 30, 7, 7, "S");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...C.gold);
  doc.text("NJ", MARGIN + 15, 53, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...C.muted);
  doc.text(opts.eyebrow.toUpperCase(), MARGIN + 42, 44);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.setTextColor(...C.text);
  doc.text(opts.title, MARGIN + 42, 62);

  if (opts.subtitle) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(...C.muted);
    doc.text(opts.subtitle, MARGIN + 42, 76);
  }

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...C.muted);
  doc.text(`Generated ${fmtGenerated()}`, PAGE_W - MARGIN, 44, { align: "right" });

  doc.setDrawColor(...C.border);
  doc.setLineWidth(0.75);
  doc.line(MARGIN, 88, PAGE_W - MARGIN, 88);

  return CONTENT_TOP;
}

function paginateFooters(doc: jsPDF, tag: string) {
  const count = doc.getNumberOfPages();
  for (let i = 1; i <= count; i++) {
    doc.setPage(i);
    doc.setDrawColor(...C.border);
    doc.setLineWidth(0.5);
    doc.line(MARGIN, PAGE_H - 46, PAGE_W - MARGIN, PAGE_H - 46);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...C.muted);
    doc.text(tag, MARGIN, PAGE_H - 30);
    doc.text("For personal record-keeping · generated locally", PAGE_W / 2, PAGE_H - 30, { align: "center" });
    doc.text(`Page ${i} of ${count}`, PAGE_W - MARGIN, PAGE_H - 30, { align: "right" });
  }
}

function sectionLabel(doc: jsPDF, text: string, x: number, y: number) {
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(...C.gold);
  doc.text(text.toUpperCase(), x, y);
  doc.setDrawColor(...C.border);
  doc.setLineWidth(0.5);
  doc.line(x, y + 5, PAGE_W - MARGIN, y + 5);
  return y + 22;
}

type Tile = { label: string; value: string; tone?: "profit" | "loss" | "neutral" };

function drawKpiGrid(doc: jsPDF, x: number, y: number, width: number, tiles: Tile[], cols = 3) {
  const gap = 10;
  const tileW = (width - gap * (cols - 1)) / cols;
  const tileH = 54;
  tiles.forEach((tile, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const tx = x + col * (tileW + gap);
    const ty = y + row * (tileH + gap);
    doc.setFillColor(...C.panel);
    doc.setDrawColor(...C.border);
    doc.setLineWidth(0.6);
    doc.roundedRect(tx, ty, tileW, tileH, 6, 6, "FD");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.3);
    doc.setTextColor(...C.muted);
    doc.text(tile.label.toUpperCase(), tx + 10, ty + 18);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13.5);
    doc.setTextColor(...(tile.tone === "profit" ? C.profit : tile.tone === "loss" ? C.loss : C.text));
    doc.text(tile.value, tx + 10, ty + 38);
  });
  const rows = Math.ceil(tiles.length / cols);
  return y + rows * (tileH + gap) - gap;
}

function drawEquitySpark(doc: jsPDF, x: number, y: number, width: number, height: number, points: number[]) {
  doc.setFillColor(...C.panel);
  doc.setDrawColor(...C.border);
  doc.setLineWidth(0.6);
  doc.roundedRect(x, y, width, height, 6, 6, "FD");

  if (points.length < 2) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(...C.muted);
    doc.text("Not enough closed trades yet for an equity curve.", x + 14, y + height / 2);
    return;
  }

  const pad = 14;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  const innerW = width - pad * 2;
  const innerH = height - pad * 2;
  const stepX = innerW / (points.length - 1);

  const coords = points.map((v, i) => ({
    x: x + pad + i * stepX,
    y: y + pad + innerH - ((v - min) / span) * innerH,
  }));

  doc.setDrawColor(...(points[points.length - 1] >= points[0] ? C.profit : C.loss));
  doc.setLineWidth(1.4);
  for (let i = 0; i < coords.length - 1; i++) {
    doc.line(coords[i].x, coords[i].y, coords[i + 1].x, coords[i + 1].y);
  }

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...C.muted);
  doc.text(money(points[0]), x + pad, y + height - 4);
  doc.text(money(points[points.length - 1]), x + width - pad, y + height - 4, { align: "right" });
}

const tableTheme = {
  theme: "plain" as const,
  styles: {
    font: "helvetica",
    fontSize: 8.3,
    textColor: C.text,
    fillColor: C.bg,
    lineColor: C.border,
    lineWidth: 0.4,
    cellPadding: 6,
  },
  headStyles: {
    fillColor: C.panel2,
    textColor: C.gold,
    fontStyle: "bold" as const,
    fontSize: 7.8,
  },
  alternateRowStyles: {
    fillColor: C.panel,
  },
};

/* ── 1. Raw CSV export ──────────────────────────────────────────────── */

export function exportTradesCsv(trades: Trade[]) {
  const blob = new Blob([tradesToCSV(trades)], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `nonjournal-trades-${stamp()}.csv`;
  link.click();
  URL.revokeObjectURL(url);
  recordExport("Trades (CSV)");
}

/* ── 2. Full trade log PDF ──────────────────────────────────────────── */

export function exportTradeLogPdf(trades: DerivedTrade[], profile: Profile) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const ordered = trades.slice().reverse();
  const body = ordered.map((t) => [
    t.date,
    t.symbol,
    t.direction.toUpperCase(),
    t.lots.toFixed(2),
    String(t.openPrice),
    String(t.closePrice),
    t.pips.toFixed(1),
    t.rMultiple !== null ? `${t.rMultiple.toFixed(2)}R` : "—",
    t.session,
    signed(t.profit),
  ]);

  autoTable(doc, {
    ...tableTheme,
    startY: CONTENT_TOP,
    margin: { left: MARGIN, right: MARGIN, top: CONTENT_TOP, bottom: 60 },
    head: [["Date", "Symbol", "Side", "Lots", "Entry", "Exit", "Pips", "R", "Session", "P&L"]],
    body,
    columnStyles: {
      3: { halign: "right" }, 4: { halign: "right" }, 5: { halign: "right" },
      6: { halign: "right" }, 7: { halign: "right" }, 9: { halign: "right" },
    },
    didParseCell: (data) => {
      if (data.section !== "body") return;
      if (data.column.index === 9) {
        const v = String(data.cell.raw);
        data.cell.styles.textColor = v.trim().startsWith("-") ? C.loss : C.profit;
        data.cell.styles.fontStyle = "bold";
      }
      if (data.column.index === 2) {
        data.cell.styles.textColor = data.cell.raw === "BUY" ? C.profit : C.loss;
        data.cell.styles.fontStyle = "bold";
      }
    },
    willDrawPage: (data) => {
      drawHeader(doc, {
        eyebrow: `${profile.platform} · ${profile.accountType === "prop" ? "Prop account" : "Broker account"}`,
        title: "Trade Log",
        subtitle: data.pageNumber === 1
          ? `${trades.length} trades · ${money(trades.reduce((s, t) => s + t.profit, 0))} net`
          : "Continued",
      });
    },
  });

  if (trades.length === 0) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(...C.muted);
    doc.text("No trades logged yet.", MARGIN, CONTENT_TOP + 20);
  }

  paginateFooters(doc, "NonJournal Pro · Trade Log");
  doc.save(`nonjournal-trade-log-${stamp()}.pdf`);
  recordExport("Trade log (PDF)");
}

/* ── 3. Monthly report PDF ──────────────────────────────────────────── */

export function exportMonthlyReportPdf(
  monthTrades: DerivedTrade[],
  monthEntries: JournalEntry[],
  profile: Profile,
  monthLabel: string,
) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  let y = drawHeader(doc, {
    eyebrow: `${profile.platform} · Monthly report`,
    title: monthLabel,
    subtitle: `${monthTrades.length} trades logged this month`,
  });

  const netPnl = monthTrades.reduce((s, t) => s + t.profit, 0);
  const wins = monthTrades.filter((t) => t.isWin).length;
  const winRate = monthTrades.length ? (wins / monthTrades.length) * 100 : 0;

  const byDate = new Map<string, DerivedTrade[]>();
  for (const t of monthTrades) byDate.set(t.date, [...(byDate.get(t.date) ?? []), t]);
  const dayRows = [...byDate.entries()]
    .map(([date, ts]) => ({ date, pnl: ts.reduce((s, t) => s + t.profit, 0), n: ts.length, ts }))
    .sort((a, b) => a.date.localeCompare(b.date));
  const activeDays = dayRows.length;
  const bestDay = dayRows.length ? [...dayRows].sort((a, b) => b.pnl - a.pnl)[0] : null;
  const worstDay = dayRows.length ? [...dayRows].sort((a, b) => a.pnl - b.pnl)[0] : null;
  const avgPerDay = activeDays ? netPnl / activeDays : 0;

  y = sectionLabel(doc, "Month at a glance", MARGIN, y + 4);
  y = drawKpiGrid(doc, MARGIN, y, PAGE_W - MARGIN * 2, [
    { label: "Net P&L", value: monthTrades.length ? signed(netPnl) : "—", tone: netPnl >= 0 ? "profit" : "loss" },
    { label: "Win rate", value: monthTrades.length ? pct(winRate, 0) : "—" },
    { label: "Active days", value: String(activeDays) },
    { label: "Avg / day", value: activeDays ? signed(avgPerDay) : "—", tone: avgPerDay >= 0 ? "profit" : "loss" },
    { label: "Best day", value: bestDay ? `${bestDay.date.slice(-2)} · ${signed(bestDay.pnl)}` : "—", tone: "profit" },
    { label: "Worst day", value: worstDay ? `${worstDay.date.slice(-2)} · ${signed(worstDay.pnl)}` : "—", tone: "loss" },
  ], 3);

  if (dayRows.length) {
    doc.addPage();
    autoTable(doc, {
      ...tableTheme,
      startY: CONTENT_TOP,
      margin: { left: MARGIN, right: MARGIN, top: CONTENT_TOP, bottom: 60 },
      head: [["Date", "Weekday", "Trades", "Win rate", "Net P&L"]],
      body: dayRows.map((d) => {
        const dWinRate = (d.ts.filter((t) => t.isWin).length / d.ts.length) * 100;
        const wd = WEEKDAYS[new Date(`${d.date}T00:00:00Z`).getUTCDay()];
        return [d.date, wd, String(d.n), pct(dWinRate, 0), signed(d.pnl)];
      }),
      columnStyles: { 2: { halign: "right" }, 3: { halign: "right" }, 4: { halign: "right" } },
      didParseCell: (data) => {
        if (data.section === "body" && data.column.index === 4) {
          const v = String(data.cell.raw);
          data.cell.styles.textColor = v.trim().startsWith("-") ? C.loss : C.profit;
          data.cell.styles.fontStyle = "bold";
        }
      },
      willDrawPage: (data) => {
        drawHeader(doc, {
          eyebrow: `${profile.platform} · Monthly report`,
          title: monthLabel,
          subtitle: data.pageNumber === 1 ? "Day-by-day breakdown" : "Day-by-day breakdown · continued",
        });
      },
    });
  }

  if (monthEntries.length) {
    doc.addPage();
    let ny = drawHeader(doc, {
      eyebrow: `${profile.platform} · Monthly report`,
      title: monthLabel,
      subtitle: "Journal notes",
    });
    ny = sectionLabel(doc, "Journal notes", MARGIN, ny + 4);

    for (const e of monthEntries) {
      if (ny > PAGE_H - 140) {
        doc.addPage();
        ny = drawHeader(doc, { eyebrow: `${profile.platform} · Monthly report`, title: monthLabel, subtitle: "Journal notes · continued" });
      }
      doc.setFillColor(...C.panel);
      doc.setDrawColor(...C.border);
      doc.setLineWidth(0.6);
      const bodyLines = doc.splitTextToSize(e.body || "", PAGE_W - MARGIN * 2 - 24);
      const lessonLines = e.lessons ? doc.splitTextToSize(`Lesson: ${e.lessons}`, PAGE_W - MARGIN * 2 - 24) : [];
      const boxH = 40 + bodyLines.length * 11 + (lessonLines.length ? lessonLines.length * 11 + 8 : 0);
      doc.roundedRect(MARGIN, ny, PAGE_W - MARGIN * 2, boxH, 6, 6, "FD");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.setTextColor(...C.text);
      doc.text(`${e.date} — ${e.title}`, MARGIN + 12, ny + 18);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(...C.muted);
      doc.text(`Mood ${e.mood}/5`, PAGE_W - MARGIN - 12, ny + 18, { align: "right" });

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.3);
      doc.setTextColor(...C.muted);
      doc.text(bodyLines, MARGIN + 12, ny + 32);

      if (lessonLines.length) {
        doc.setTextColor(...C.gold);
        doc.text(lessonLines, MARGIN + 12, ny + 32 + bodyLines.length * 11 + 6);
      }

      ny += boxH + 12;
    }
  }

  paginateFooters(doc, `NonJournal Pro · ${monthLabel}`);
  doc.save(`nonjournal-monthly-report-${monthLabel.replace(/\s+/g, "-").toLowerCase()}.pdf`);
  recordExport(`Monthly report (${monthLabel})`);
}

/* ── 4. Performance summary PDF (one-pager) ─────────────────────────── */

export function exportPerformanceSummaryPdf(a: Analytics, profile: Profile) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  let y = drawHeader(doc, {
    eyebrow: `${profile.platform} · ${profile.accountType === "prop" ? "Prop account" : "Broker account"}`,
    title: "Performance Summary",
    subtitle: `All-time · ${a.totalTrades} trades · ${money(profile.accountSize)} account`,
  });

  y = sectionLabel(doc, "Key performance indicators", MARGIN, y + 4);
  y = drawKpiGrid(doc, MARGIN, y, PAGE_W - MARGIN * 2, [
    { label: "Net P&L", value: money(a.totalProfit), tone: a.totalProfit >= 0 ? "profit" : "loss" },
    { label: "Win rate", value: pct(a.winRate, 0) },
    { label: "Profit factor", value: Number.isFinite(a.profitFactor) ? a.profitFactor.toFixed(2) : "∞" },
    { label: "Expectancy", value: money(a.expectancy), tone: a.expectancy >= 0 ? "profit" : "loss" },
    { label: "Avg R multiple", value: `${a.avgR.toFixed(2)}R` },
    { label: "Max drawdown", value: `${a.maxDrawdownPct.toFixed(1)}%`, tone: "loss" },
    { label: "Sharpe ratio", value: a.sharpe.toFixed(2) },
    { label: "Sortino ratio", value: a.sortino.toFixed(2) },
    { label: "Total trades", value: String(a.totalTrades) },
    { label: "Best win streak", value: String(a.maxWinStreak), tone: "profit" },
    { label: "Worst loss streak", value: String(a.maxLossStreak), tone: "loss" },
    { label: "Active days", value: String(a.activeDays) },
  ], 4);

  y += 26;
  y = sectionLabel(doc, "Equity curve", MARGIN, y);
  drawEquitySpark(doc, MARGIN, y, PAGE_W - MARGIN * 2, 110, a.equityCurve.map((p) => p.equity));
  y += 110 + 26;

  y = sectionLabel(doc, "Discipline & consistency", MARGIN, y);
  const disciplineTiles: Tile[] = [
    { label: "Rules followed", value: a.disciplineRate === null ? "—" : pct(a.disciplineRate, 0) },
    { label: "Day win rate", value: pct(a.dayWinRate, 0) },
    { label: "Avg holding time", value: a.avgHolding ? `${Math.round(a.avgHolding)}m` : "—" },
    { label: "Current streak", value: `${a.currentStreak > 0 ? "+" : ""}${a.currentStreak}`, tone: a.currentStreak >= 0 ? "profit" : "loss" },
  ];
  drawKpiGrid(doc, MARGIN, y, PAGE_W - MARGIN * 2, disciplineTiles, 4);

  paginateFooters(doc, "NonJournal Pro · Performance Summary");
  doc.save(`nonjournal-performance-summary-${stamp()}.pdf`);
  recordExport("Performance summary (PDF)");
}

/* ── 5. Full workspace / settings-only JSON backups ─────────────────────
 * These power "Export full workspace" and "Export settings" in Data &
 * Backup. They're a distinct, simple JSON format — intentionally separate
 * from the CSV/PDF report exports above, which are for reading, not for
 * round-tripping back into the app. `WORKSPACE_BACKUP_VERSION` lets a
 * future import path detect and reject an incompatible/older shape. */

export const WORKSPACE_BACKUP_VERSION = 1;

export type WorkspaceBackupFile = {
  __app: "NonJournal Pro";
  __type: "workspace-backup";
  version: number;
  exportedAt: string;
  data: {
    profile: State["profile"];
    trades: State["trades"];
    entries: State["entries"];
    rules: State["rules"];
    manualAccounts: State["manualAccounts"];
    removedAccountIds: State["removedAccountIds"];
    activeAccountId: State["activeAccountId"];
    preferences: State["preferences"];
  };
};

export type SettingsBackupFile = {
  __app: "NonJournal Pro";
  __type: "settings-backup";
  version: number;
  exportedAt: string;
  data: {
    profile: State["profile"];
    preferences: State["preferences"];
  };
};

function downloadJson(payload: unknown, filename: string) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

/** Downloads everything: profile, trades, journal, rules, accounts, and preferences. */
export function exportWorkspaceJson(state: State) {
  const payload: WorkspaceBackupFile = {
    __app: "NonJournal Pro",
    __type: "workspace-backup",
    version: WORKSPACE_BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    data: {
      profile: state.profile,
      trades: state.trades,
      entries: state.entries,
      rules: state.rules,
      manualAccounts: state.manualAccounts,
      removedAccountIds: state.removedAccountIds,
      activeAccountId: state.activeAccountId,
      preferences: state.preferences,
    },
  };
  downloadJson(payload, `nonjournal-workspace-${stamp()}.json`);
  recordExport("Full workspace (JSON)");
  return payload;
}

/** Downloads only profile + preferences — no trades or journal content. */
export function exportSettingsJson(state: State) {
  const payload: SettingsBackupFile = {
    __app: "NonJournal Pro",
    __type: "settings-backup",
    version: WORKSPACE_BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    data: {
      profile: state.profile,
      preferences: state.preferences,
    },
  };
  downloadJson(payload, `nonjournal-settings-${stamp()}.json`);
  recordExport("Settings (JSON)");
  return payload;
}
