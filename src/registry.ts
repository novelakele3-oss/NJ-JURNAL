/**
 * registry.ts
 * -----------------------------------------------------------------------
 * THE pluggable architecture (Prompt 1's deliverable).
 *
 * This is the only file that knows about the *set* of supported brokers.
 * Adding support for a new broker/prop firm is: write one file that
 * implements BrokerParser, add it to PARSERS below. Nothing about CSV
 * parsing, detection, or import logic lives here beyond that wiring —
 * so this file never grows broker-specific branching logic.
 *
 * Detection strategy:
 *   1. Ask every registered parser to score its confidence (0-1) against
 *      the file's header row + first few data lines.
 *   2. Take the highest-scoring parser, provided it clears a minimum
 *      confidence threshold.
 *   3. Below that threshold, fall back to the generic parser and flag it
 *      clearly in the result so callers can warn the user rather than
 *      silently trusting an unverified mapping.
 *   4. Callers can always override auto-detection (e.g. a "this is my
 *      Exness file" dropdown) via importCsv(text, { brokerId: "exness" }).
 * -----------------------------------------------------------------------
 */
import { detectDelimiter, splitCsvLine, splitLines } from "./csvUtils";
import { genericParser } from "./parsers/generic";
import { exnessParser } from "./parsers/exness";
import { ftmoParser } from "./parsers/ftmo";
import { ctraderParser } from "./parsers/ctrader";
import { interactiveBrokersParser } from "./parsers/interactiveBrokers";
import type { BrokerParser, ParseResult } from "./types";

/** Register new broker/prop-firm parsers here — this is the single wiring point. */
export const PARSERS: BrokerParser[] = [exnessParser, ftmoParser, ctraderParser, interactiveBrokersParser];

/** Minimum confidence score required to auto-select a broker-specific parser over the generic fallback. */
const DETECTION_THRESHOLD = 0.5;

export interface DetectionCandidate {
  brokerId: string;
  displayName: string;
  score: number;
}

export interface DetectionResult {
  chosen: BrokerParser;
  usedFallback: boolean;
  candidates: DetectionCandidate[];
}

/** Scores every registered parser against the given CSV text and picks the best match. */
export function detectParser(csvText: string): DetectionResult {
  const lines = splitLines(csvText);
  if (lines.length === 0) {
    return { chosen: genericParser, usedFallback: true, candidates: [] };
  }

  const delimiter = detectDelimiter(lines[0]);
  const headerRow = splitCsvLine(lines[0], delimiter);
  const sampleDataLines = lines.slice(1, 11);

  const candidates: DetectionCandidate[] = PARSERS.map((p) => ({
    brokerId: p.id,
    displayName: p.displayName,
    score: safeDetect(p, headerRow, sampleDataLines),
  })).sort((a, b) => b.score - a.score);

  const best = candidates[0];
  if (best && best.score >= DETECTION_THRESHOLD) {
    const chosen = PARSERS.find((p) => p.id === best.brokerId)!;
    return { chosen, usedFallback: false, candidates };
  }

  return { chosen: genericParser, usedFallback: true, candidates };
}

function safeDetect(parser: BrokerParser, headerRow: string[], sampleDataLines: string[]): number {
  try {
    const score = parser.detect(headerRow, sampleDataLines);
    return Number.isFinite(score) ? Math.max(0, Math.min(1, score)) : 0;
  } catch {
    // A broken detect() in one parser must never break import for every other broker.
    return 0;
  }
}

export interface ImportOptions {
  /** Skip auto-detection and force a specific registered parser id (or "generic"). */
  brokerId?: string;
}

export interface ImportOutcome extends ParseResult {
  /** Whether the broker was auto-detected (true) or explicitly chosen by the caller (false). */
  autoDetected: boolean;
  /** All candidate scores considered during detection, for debugging/UI ("did you mean X?"). */
  detectionCandidates: DetectionCandidate[];
}

/** Main entry point: parses a CSV file's text into normalized trades using the right broker parser. */
export function importCsv(csvText: string, options: ImportOptions = {}): ImportOutcome {
  if (options.brokerId) {
    const forced = [...PARSERS, genericParser].find((p) => p.id === options.brokerId);
    if (!forced) {
      throw new RangeError(
        `Unknown brokerId "${options.brokerId}". Registered parsers: ${[...PARSERS, genericParser].map((p) => p.id).join(", ")}`
      );
    }
    return { ...forced.parse(csvText), autoDetected: false, detectionCandidates: [] };
  }

  const detection = detectParser(csvText);
  return {
    ...detection.chosen.parse(csvText),
    autoDetected: true,
    detectionCandidates: detection.candidates,
  };
}

/** For UI: list of brokers available in a "select your broker" dropdown, generic excluded. */
export function listSupportedBrokers(): Array<{ id: string; displayName: string }> {
  return PARSERS.map((p) => ({ id: p.id, displayName: p.displayName }));
}
