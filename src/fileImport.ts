/**
 * fileImport.ts
 * -----------------------------------------------------------------------
 * Browser-facing entry point for the "drop/upload a CSV file" flow.
 *
 * Everything else in this system (`registry.ts`, `parsers/*`) works on
 * plain CSV *text* — that's intentional, it keeps the parsing logic
 * testable without a DOM. This file is the thin, real-world layer on top
 * of that: it takes the actual `File` a user dropped or picked, validates
 * it's something worth attempting to parse *before* doing any work, reads
 * it asynchronously (so a caller can show a loading state for the whole
 * read+parse duration), and turns any failure into a clear, typed result
 * instead of a thrown exception or a silently-empty import.
 *
 * Intended caller shape (e.g. a React drop-zone component):
 *
 *   setStatus("loading");
 *   const outcome = await importCsvFile(file);
 *   if (!outcome.ok) {
 *     setStatus("error");
 *     showMessage(outcome.reason);
 *   } else {
 *     setStatus("done");
 *     showTrades(outcome.result.trades);
 *   }
 * -----------------------------------------------------------------------
 */
import { importCsv, type ImportOptions, type ImportOutcome } from "./registry";

/** Hard cap so a huge/wrong file (e.g. an accidentally-dropped video) doesn't hang the tab reading it. */
const MAX_FILE_BYTES = 25 * 1024 * 1024; // 25 MB

/** Extensions we'll attempt to read as CSV text. Broker "CSV" exports are occasionally .txt. */
const ACCEPTED_EXTENSIONS = [".csv", ".txt"];

/** MIME types browsers commonly report for CSV/plain-text files (varies by OS/browser). */
const ACCEPTED_MIME_TYPES = new Set(["text/csv", "application/vnd.ms-excel", "text/plain", ""]);

export type FileImportResult =
  | { ok: true; fileName: string; fileSizeBytes: number; result: ImportOutcome }
  | { ok: false; fileName: string; fileSizeBytes: number; reason: string };

function hasAcceptedExtension(fileName: string): boolean {
  const lower = fileName.toLowerCase();
  return ACCEPTED_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

/**
 * Quick, cheap sniff for "this almost certainly isn't a text CSV" before we spend time
 * reading/parsing it — binary formats often smuggle a .csv extension (e.g. a renamed .xlsx).
 */
function looksBinary(text: string): boolean {
  // Excel .xlsx/.xls files are zip/OLE containers; their first bytes decode to control
  // characters / the "PK" zip signature when misread as text, never valid CSV content.
  if (text.startsWith("PK\u0003\u0004") || text.startsWith("\u00D0\u00CF\u0011\u00E0")) return true;
  // A high proportion of non-printable characters in the first chunk is a strong binary signal.
  const sample = text.slice(0, 2000);
  if (sample.length === 0) return false;
  let controlCount = 0;
  for (let i = 0; i < sample.length; i++) {
    const code = sample.charCodeAt(i);
    // Allow common whitespace (tab/newline/CR); anything else below 0x20 is suspicious.
    if (code < 0x20 && code !== 9 && code !== 10 && code !== 13) controlCount++;
  }
  return controlCount / sample.length > 0.05;
}

function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
    reader.onerror = () => reject(reader.error ?? new Error("Failed to read file."));
    reader.onabort = () => reject(new Error("File read was aborted."));
    reader.readAsText(file);
  });
}

/**
 * Validates, reads, and parses a dropped/selected File end-to-end. Never throws for
 * ordinary "bad file" cases — those come back as `{ ok: false, reason }` so a UI can
 * show a clear inline error instead of an unhandled rejection.
 */
export async function importCsvFile(file: File, options: ImportOptions = {}): Promise<FileImportResult> {
  const fileName = file.name || "upload.csv";
  const fileSizeBytes = file.size;

  if (fileSizeBytes === 0) {
    return { ok: false, fileName, fileSizeBytes, reason: "This file is empty." };
  }

  if (fileSizeBytes > MAX_FILE_BYTES) {
    return {
      ok: false,
      fileName,
      fileSizeBytes,
      reason: `File is too large (${(fileSizeBytes / (1024 * 1024)).toFixed(1)} MB). Export a smaller date range and try again.`,
    };
  }

  if (!hasAcceptedExtension(fileName)) {
    return {
      ok: false,
      fileName,
      fileSizeBytes,
      reason: `"${fileName}" isn't a CSV file. Export your trade history as .csv from your broker/prop firm and try again.`,
    };
  }

  if (file.type && !ACCEPTED_MIME_TYPES.has(file.type)) {
    return {
      ok: false,
      fileName,
      fileSizeBytes,
      reason: `"${fileName}" looks like a ${file.type} file, not a CSV. Export your trade history as .csv and try again.`,
    };
  }

  let text: string;
  try {
    text = await readFileAsText(file);
  } catch {
    return { ok: false, fileName, fileSizeBytes, reason: `Couldn't read "${fileName}". The file may be corrupted.` };
  }

  if (looksBinary(text)) {
    return {
      ok: false,
      fileName,
      fileSizeBytes,
      reason: `"${fileName}" doesn't look like a text CSV file (it may be a renamed Excel/binary file). Re-export as CSV and try again.`,
    };
  }

  if (text.trim().length === 0) {
    return { ok: false, fileName, fileSizeBytes, reason: `"${fileName}" is empty.` };
  }

  const result = importCsv(text, options);

  // A recognized-but-empty result (e.g. header-only file, or every row failed to parse)
  // is still a "successful" run of the pipeline — surface it as ok:true with zero trades
  // plus its issues[], rather than a hard failure, so the caller can show the specific
  // per-row reasons instead of a generic error.
  return { ok: true, fileName, fileSizeBytes, result };
}
