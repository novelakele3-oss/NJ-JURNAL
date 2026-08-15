// Copies the app's current CSS custom properties (dark or light, whichever is
// active) into the exported SVG so colors defined as var(--color-x) still
// resolve correctly once the chart is serialized outside the page's DOM.
const CSS_VARS = [
  "background", "foreground", "card", "card-foreground", "popover", "popover-foreground",
  "primary", "primary-foreground", "secondary", "secondary-foreground", "muted", "muted-foreground",
  "accent", "accent-foreground", "destructive", "destructive-foreground", "border", "input", "ring",
  "profit", "loss", "gold", "surface", "surface-2",
  "chart-1", "chart-2", "chart-3", "chart-4", "chart-5",
  "color-background", "color-foreground", "color-card", "color-card-foreground", "color-popover",
  "color-popover-foreground", "color-primary", "color-primary-foreground", "color-secondary",
  "color-secondary-foreground", "color-muted", "color-muted-foreground", "color-accent",
  "color-accent-foreground", "color-destructive", "color-destructive-foreground", "color-border",
  "color-input", "color-ring", "color-profit", "color-loss", "color-gold", "color-surface", "color-surface-2",
  "color-chart-1", "color-chart-2", "color-chart-3", "color-chart-4", "color-chart-5",
];

/** Builds the `<style>` block that copies the app's live theme colors into an exported SVG. */
function themeStyleEl(extra = "") {
  const cs = getComputedStyle(document.documentElement);
  const varsCss = CSS_VARS.map((name) => {
    const value = cs.getPropertyValue(`--${name}`).trim();
    return value ? `--${name}: ${value};` : "";
  }).join(" ");
  const style = document.createElementNS("http://www.w3.org/2000/svg", "style");
  style.textContent = `svg { ${varsCss} font-family: 'DM Sans', ui-sans-serif, system-ui, sans-serif; } ${extra}`;
  return style;
}

/** Rasterizes a built SVG element to a JPG (opaque background) or PNG and triggers a download. */
async function rasterizeSvg(
  svg: SVGSVGElement,
  width: number,
  height: number,
  filename: string,
  format: "jpg" | "png",
) {
  const svgString = new XMLSerializer().serializeToString(svg);
  const svgBlob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("Failed to render image"));
      img.src = url;
    });

    const scale = 2;
    const canvas = document.createElement("canvas");
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas not supported");
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0, width, height);

    const mime = format === "jpg" ? "image/jpeg" : "image/png";
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, mime, 0.95));
    if (!blob) throw new Error(`Failed to generate ${format.toUpperCase()}`);

    const link = document.createElement("a");
    const objectUrl = URL.createObjectURL(blob);
    link.href = objectUrl;
    link.download = `${filename}.${format}`;
    link.click();
    URL.revokeObjectURL(objectUrl);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export type CalendarExportCell = {
  date: string;
  day: number;
  inMonth: boolean;
  isToday: boolean;
  isBest: boolean;
  hasNote: boolean;
  hasRuleBreak: boolean;
  pnl: number;
  count: number;
  winRate: number;
};

const CAL_DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/**
 * Draws the performance calendar (same colors/logic as the on-screen grid)
 * onto an SVG, then rasterizes it to a downloadable JPG image.
 */
export async function downloadCalendarAsJpg(opts: {
  monthLabel: string;
  monthPnl: number;
  tradeCount: number;
  weeks: CalendarExportCell[][];
  maxAbs: number;
  filename: string;
}) {
  const { monthLabel, monthPnl, tradeCount, weeks, maxAbs, filename } = opts;

  const cellW = 148;
  const cellH = 88;
  const weekColW = 104;
  const gap = 8;
  const padX = 20;
  const titleH = 64;
  const dowH = 26;
  const padBottom = 16;

  const gridW = cellW * 7 + gap * 6 + gap + weekColW;
  const width = padX * 2 + gridW;
  const height = titleH + dowH + weeks.length * (cellH + gap) - gap + padBottom;

  const svgNs = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNs, "svg") as SVGSVGElement;
  svg.setAttribute("xmlns", svgNs);
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.setAttribute("width", String(width));
  svg.setAttribute("height", String(height));

  svg.appendChild(themeStyleEl());

  const bg = document.createElementNS(svgNs, "rect");
  bg.setAttribute("x", "0");
  bg.setAttribute("y", "0");
  bg.setAttribute("width", String(width));
  bg.setAttribute("height", String(height));
  bg.setAttribute("fill", "var(--color-surface)");
  svg.appendChild(bg);

  const add = (el: SVGElement) => svg.appendChild(el);
  const text = (
    x: number, y: number, str: string,
    o: { size?: number; weight?: number; fill?: string; anchor?: string; family?: string } = {},
  ) => {
    const t = document.createElementNS(svgNs, "text");
    t.setAttribute("x", String(x));
    t.setAttribute("y", String(y));
    t.setAttribute("font-size", String(o.size ?? 12));
    t.setAttribute("font-weight", String(o.weight ?? 500));
    t.setAttribute("fill", o.fill ?? "var(--color-foreground)");
    t.setAttribute("text-anchor", o.anchor ?? "start");
    if (o.family) t.setAttribute("font-family", o.family);
    t.textContent = str;
    add(t);
  };

  // Title
  text(padX, 30, esc(monthLabel), { size: 19, weight: 700 });
  const summary = `${tradeCount} trades · ${monthPnl >= 0 ? "+" : ""}$${monthPnl.toFixed(2)}`;
  text(padX, 50, summary, { size: 12, weight: 500, fill: "var(--color-muted-foreground)" });

  // Day-of-week header
  let x = padX;
  const dowY = titleH + 18;
  for (const d of CAL_DOW) {
    text(x, dowY, d, { size: 10.5, weight: 600, fill: "var(--color-muted-foreground)" });
    x += cellW + gap;
  }
  text(x + weekColW, dowY, "Week", { size: 10.5, weight: 600, fill: "var(--color-muted-foreground)", anchor: "end" });

  // Grid
  let y = titleH + dowH;
  for (const week of weeks) {
    let cx = padX;
    const weekPnl = week.reduce((s, c) => s + c.pnl, 0);
    const weekCount = week.reduce((s, c) => s + c.count, 0);

    for (const cell of week) {
      const active = cell.count > 0 && cell.inMonth;
      const intensity = cell.count ? Math.min(1, 0.18 + (Math.abs(cell.pnl) / maxAbs) * 0.72) : 0;
      const tone = cell.pnl >= 0 ? "profit" : "loss";

      const rect = document.createElementNS(svgNs, "rect");
      rect.setAttribute("x", String(cx));
      rect.setAttribute("y", String(y));
      rect.setAttribute("width", String(cellW));
      rect.setAttribute("height", String(cellH));
      rect.setAttribute("rx", "10");
      rect.setAttribute(
        "fill",
        active
          ? `color-mix(in oklab, var(--color-${tone}) ${intensity * 24}%, var(--color-surface-2) ${100 - intensity * 24}%)`
          : "var(--color-surface-2)",
      );
      rect.setAttribute("opacity", cell.inMonth ? "1" : "0.35");
      rect.setAttribute(
        "stroke",
        active
          ? `color-mix(in oklab, var(--color-${tone}) ${20 + intensity * 45}%, var(--color-border))`
          : "var(--color-border)",
      );
      rect.setAttribute("stroke-width", cell.isToday ? "2" : "1");
      if (cell.isToday) rect.setAttribute("stroke", "var(--color-primary)");
      add(rect);

      text(cx + 10, y + 20, String(cell.day), { size: 11, fill: "var(--color-muted-foreground)" });

      const badges: string[] = [];
      if (cell.hasNote) badges.push("note");
      if (cell.isBest) badges.push("★");
      if (cell.hasRuleBreak) badges.push("!");
      if (badges.length) {
        text(cx + cellW - 10, y + 20, badges.join(" "), { size: 10, fill: "var(--color-primary)", anchor: "end" });
      }

      if (cell.count > 0) {
        text(cx + 10, y + cellH - 24, `${cell.pnl >= 0 ? "+" : ""}$${cell.pnl.toFixed(2)}`, {
          size: 13, weight: 700, fill: `var(--color-${tone})`,
        });
        text(cx + 10, y + cellH - 9, `${cell.count} ${cell.count === 1 ? "trade" : "trades"} · ${cell.winRate.toFixed(0)}% WR`, {
          size: 9.5, fill: "var(--color-muted-foreground)",
        });
      } else if (cell.isToday && cell.inMonth) {
        text(cx + 10, y + cellH - 12, "Today", { size: 9.5, weight: 600, fill: "var(--color-primary)" });
      }

      cx += cellW + gap;
    }

    // Week total column
    text(cx + weekColW - 6, y + 20, "Total", { size: 9.5, fill: "var(--color-muted-foreground)", anchor: "end" });
    text(cx + weekColW - 6, y + cellH - 24, weekCount ? `${weekPnl >= 0 ? "+" : ""}$${weekPnl.toFixed(2)}` : "—", {
      size: 13, weight: 700, fill: weekPnl >= 0 ? "var(--color-profit)" : "var(--color-loss)", anchor: "end",
    });
    text(cx + weekColW - 6, y + cellH - 9, `${weekCount} trades`, {
      size: 9.5, fill: "var(--color-muted-foreground)", anchor: "end",
    });

    y += cellH + gap;
  }

  await rasterizeSvg(svg, width, height, filename, "jpg");
}

export async function downloadChartAsPng(container: HTMLElement, filename: string) {
  const svg = container.querySelector("svg");
  if (!svg) throw new Error("No chart found to export");

  const rect = svg.getBoundingClientRect();
  const width = Math.max(1, Math.round(rect.width));
  const height = Math.max(1, Math.round(rect.height));

  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("width", String(width));
  clone.setAttribute("height", String(height));

  const cs = getComputedStyle(document.documentElement);
  const varsCss = CSS_VARS.map((name) => {
    const value = cs.getPropertyValue(`--${name}`).trim();
    return value ? `--${name}: ${value};` : "";
  }).join(" ");

  const style = document.createElementNS("http://www.w3.org/2000/svg", "style");
  style.textContent = `svg { ${varsCss} font-family: 'DM Sans', ui-sans-serif, system-ui, sans-serif; }`;
  clone.insertBefore(style, clone.firstChild);

  const bg = document.createElementNS("http://www.w3.org/2000/svg", "rect");
  bg.setAttribute("x", "0");
  bg.setAttribute("y", "0");
  bg.setAttribute("width", String(width));
  bg.setAttribute("height", String(height));
  bg.setAttribute("fill", "var(--color-surface-2)");
  clone.insertBefore(bg, style.nextSibling);

  const svgString = new XMLSerializer().serializeToString(clone);
  const svgBlob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("Failed to render chart image"));
      img.src = url;
    });

    const scale = 2;
    const canvas = document.createElement("canvas");
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas not supported");
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) throw new Error("Failed to generate PNG");

    const link = document.createElement("a");
    const objectUrl = URL.createObjectURL(blob);
    link.href = objectUrl;
    link.download = `${filename}.png`;
    link.click();
    URL.revokeObjectURL(objectUrl);
  } finally {
    URL.revokeObjectURL(url);
  }
}
