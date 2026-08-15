/**
 * demo/demo.ts
 * -----------------------------------------------------------------------
 * Minimal, real drop/upload UI for the CSV import system (Prompt 5).
 * Not the trading-journal app itself — this app has no editable app UI
 * available to wire the importer into (see README) — but this exercises
 * the exact same async path a real "drop a CSV" component would:
 *
 *   idle -> (drop/select file) -> loading -> done | error
 *
 * The loading state stays up for the full read+detect+parse duration and
 * only clears once importCsvFile() resolves, so a slow read on a large
 * file can't flash a blank/half-updated UI.
 * -----------------------------------------------------------------------
 */
import { importCsvFile, computeStats, listSupportedBrokers, type FileImportResult } from "../src/index";

const dropzone = document.getElementById("dropzone") as HTMLDivElement;
const fileInput = document.getElementById("file-input") as HTMLInputElement;
const statusEl = document.getElementById("status") as HTMLDivElement;
const resultsEl = document.getElementById("results") as HTMLDivElement;
const brokerListEl = document.getElementById("broker-list") as HTMLUListElement;

// --- Populate the "supported formats" list so the demo also documents itself. ---
for (const b of listSupportedBrokers()) {
  const li = document.createElement("li");
  li.textContent = b.displayName;
  brokerListEl.appendChild(li);
}

let dragDepth = 0;

dropzone.addEventListener("dragenter", (e) => {
  e.preventDefault();
  dragDepth++;
  dropzone.classList.add("drag-over");
});
dropzone.addEventListener("dragover", (e) => e.preventDefault());
dropzone.addEventListener("dragleave", (e) => {
  e.preventDefault();
  dragDepth = Math.max(0, dragDepth - 1);
  if (dragDepth === 0) dropzone.classList.remove("drag-over");
});
dropzone.addEventListener("drop", (e) => {
  e.preventDefault();
  dragDepth = 0;
  dropzone.classList.remove("drag-over");
  const file = e.dataTransfer?.files?.[0];
  if (file) void handleFile(file);
});
dropzone.addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", () => {
  const file = fileInput.files?.[0];
  fileInput.value = "";
  if (file) void handleFile(file);
});

function setLoading(fileName: string) {
  resultsEl.innerHTML = "";
  statusEl.className = "status status--loading";
  statusEl.innerHTML = `<span class="spinner" aria-hidden="true"></span> Reading and analyzing <strong>${escapeHtml(
    fileName
  )}</strong>&hellip;`;
  dropzone.setAttribute("aria-busy", "true");
  dropzone.classList.add("is-busy");
}

function setError(message: string) {
  statusEl.className = "status status--error";
  statusEl.textContent = message;
  dropzone.removeAttribute("aria-busy");
  dropzone.classList.remove("is-busy");
}

function setDone(outcome: Extract<FileImportResult, { ok: true }>) {
  dropzone.removeAttribute("aria-busy");
  dropzone.classList.remove("is-busy");
  const { result, fileName } = outcome;
  const stats = computeStats(result.trades);

  const usedFallback = result.broker === "generic";
  statusEl.className = `status ${usedFallback ? "status--warning" : "status--success"}`;
  statusEl.textContent = usedFallback
    ? `"${fileName}" doesn't match a known broker/prop-firm format — imported ${result.trades.length} trade(s) with best-effort parsing. Please verify the numbers below.`
    : `Imported ${result.trades.length} trade(s) from ${fileName} as ${result.brokerDisplayName} (${
        result.autoDetected ? "auto-detected" : "manually selected"
      }).`;

  resultsEl.innerHTML = "";

  if (result.trades.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "No trades could be imported from this file.";
    resultsEl.appendChild(empty);
  } else {
    const summary = document.createElement("div");
    summary.className = "summary";
    summary.innerHTML = `
      <div><span class="label">Win rate</span><span class="value">${(stats.winRate * 100).toFixed(1)}%</span></div>
      <div><span class="label">Net P/L</span><span class="value">${stats.totalNetProfit.toFixed(2)}</span></div>
      <div><span class="label">Profit factor</span><span class="value">${
        stats.profitFactor === null ? "n/a" : stats.profitFactor.toFixed(2)
      }</span></div>
      <div><span class="label">Skipped rows</span><span class="value">${result.skippedRows}/${result.totalDataRows}</span></div>
    `;
    resultsEl.appendChild(summary);

    const table = document.createElement("table");
    table.innerHTML = `
      <thead><tr>
        <th>Symbol</th><th>Side</th><th>Volume</th><th>Open time</th><th>Close time</th><th>Net P/L</th>
      </tr></thead>
    `;
    const tbody = document.createElement("tbody");
    for (const t of result.trades) {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${escapeHtml(t.symbol)}</td>
        <td>${t.side}</td>
        <td>${t.volume}</td>
        <td>${t.openTime}</td>
        <td>${t.closeTime ?? "<em>open</em>"}</td>
        <td class="${t.netProfit >= 0 ? "pos" : "neg"}">${t.netProfit.toFixed(2)}</td>
      `;
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    resultsEl.appendChild(table);
  }

  if (result.issues.length > 0) {
    const issuesBox = document.createElement("div");
    issuesBox.className = "issues";
    issuesBox.innerHTML = `<h3>Issues (${result.issues.length})</h3>`;
    const ul = document.createElement("ul");
    for (const issue of result.issues.slice(0, 25)) {
      const li = document.createElement("li");
      li.textContent = `Row ${issue.row}: ${issue.message}`;
      ul.appendChild(li);
    }
    if (result.issues.length > 25) {
      const li = document.createElement("li");
      li.textContent = `…and ${result.issues.length - 25} more.`;
      ul.appendChild(li);
    }
    issuesBox.appendChild(ul);
    resultsEl.appendChild(issuesBox);
  }
}

async function handleFile(file: File) {
  // Loading state goes up immediately, synchronously, before any async work starts —
  // and stays up for the entire read+detect+parse duration via the awaited call below.
  setLoading(file.name);

  const outcome = await importCsvFile(file);

  if (!outcome.ok) {
    setError(outcome.reason);
    return;
  }

  setDone(outcome);
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}
