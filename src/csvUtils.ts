/**
 * csvUtils.ts
 * -----------------------------------------------------------------------
 * Low-level, broker-agnostic CSV utilities. No broker-specific knowledge
 * lives here — just correct CSV tokenizing, delimiter sniffing, and
 * header normalization helpers that every parser can reuse.
 * -----------------------------------------------------------------------
 */

/** Splits raw CSV text into non-empty logical rows (handles \r\n and \n). */
export function splitLines(csvText: string): string[] {
  return csvText
    .replace(/\uFEFF/g, "") // strip BOM some brokers (Exness/FTMO exports) include
    .split(/\r\n|\r|\n/)
    .filter((line) => line.trim().length > 0);
}

/**
 * Detects the most likely delimiter for a CSV line by counting candidates
 * outside of quoted spans. Brokers vary: Exness/FTMO exports have been
 * seen with comma, semicolon, and tab delimiters depending on region/locale
 * and export method (Personal Area vs MT4/5 terminal).
 */
export function detectDelimiter(headerLine: string): "," | ";" | "\t" {
  const candidates: Array<"," | ";" | "\t"> = [",", ";", "\t"];
  let best: "," | ";" | "\t" = ",";
  let bestCount = -1;
  for (const cand of candidates) {
    const count = countOutsideQuotes(headerLine, cand);
    if (count > bestCount) {
      bestCount = count;
      best = cand;
    }
  }
  return best;
}

function countOutsideQuotes(line: string, ch: string): number {
  let count = 0;
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      inQuotes = !inQuotes;
    } else if (c === ch && !inQuotes) {
      count++;
    }
  }
  return count;
}

/** Splits a single CSV line into fields, honoring quoted values and escaped quotes ("" -> "). */
export function splitCsvLine(line: string, delimiter: string): string[] {
  const fields: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const c = line[i];

    if (inQuotes) {
      if (c === '"') {
        if (line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        current += c;
      }
    } else {
      if (c === '"') {
        inQuotes = true;
      } else if (c === delimiter) {
        fields.push(current);
        current = "";
      } else {
        current += c;
      }
    }
  }
  fields.push(current);
  return fields.map((f) => f.trim());
}

/** Normalizes a header cell for tolerant matching: lowercase, strip punctuation/whitespace. */
export function normalizeHeader(h: string): string {
  return h
    .toLowerCase()
    .replace(/["']/g, "")
    .replace(/[\s_./\\-]+/g, "")
    .trim();
}

/**
 * Given a header row and a map of canonical-field -> accepted aliases,
 * returns canonical-field -> column index. Aliases are matched after
 * normalizeHeader() so "Open Time", "open_time", "OpenTime" all match.
 */
export function mapHeaderAliases(
  headerRow: string[],
  aliasMap: Record<string, string[]>
): Record<string, number> {
  const normalized = headerRow.map(normalizeHeader);
  const result: Record<string, number> = {};

  for (const [canonical, aliases] of Object.entries(aliasMap)) {
    const normalizedAliases = aliases.map(normalizeHeader);
    const idx = normalized.findIndex((h) => normalizedAliases.includes(h));
    if (idx !== -1) result[canonical] = idx;
  }
  return result;
}

/** Parses a number field defensively: strips currency symbols, spaces, thousands separators. */
export function parseNumber(raw: string | undefined): number | null {
  if (raw === undefined) return null;
  const trimmed = raw.trim();
  if (trimmed === "" || trimmed === "-" || trimmed.toLowerCase() === "n/a") return null;

  // Strip currency symbols / spaces, normalize thousands separators.
  let cleaned = trimmed.replace(/[^\d,.\-]/g, "");

  // Handle "1,234.56" vs "1.234,56" (comma-decimal locales seen in some EU exports)
  const lastComma = cleaned.lastIndexOf(",");
  const lastDot = cleaned.lastIndexOf(".");
  if (lastComma > -1 && lastComma > lastDot) {
    // comma is decimal separator
    cleaned = cleaned.replace(/\./g, "").replace(",", ".");
  } else {
    cleaned = cleaned.replace(/,/g, "");
  }

  const n = parseFloat(cleaned);
  return Number.isFinite(n) ? n : null;
}

/**
 * Parses a broker timestamp into ISO 8601. Brokers commonly use
 * "YYYY.MM.DD HH:MM:SS" (MetaTrader-style, used by both Exness and FTMO
 * exports) or "YYYY-MM-DD HH:MM:SS". Falls back to Date.parse.
 */
export function parseBrokerTimestamp(raw: string | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (trimmed === "") return null;

  // MetaTrader style: 2024.03.15 09:41:02  (also accepts 2024/03/15)
  const mtMatch = trimmed.match(
    /^(\d{4})[.\-/](\d{2})[.\-/](\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/
  );
  if (mtMatch) {
    const [, y, mo, d, h, mi, s] = mtMatch;
    return `${y}-${mo}-${d}T${h}:${mi}:${s ?? "00"}Z`;
  }

  const parsed = Date.parse(trimmed);
  if (!Number.isNaN(parsed)) return new Date(parsed).toISOString();

  return null;
}
