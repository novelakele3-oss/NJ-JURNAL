/**
 * Per-firm CSV template lock.
 *
 * The universal parser in `trade.ts` will happily read almost any broker/prop-firm export —
 * that's by design, so a paste never fails just because a platform spells "Ticket" differently.
 * This module adds a *second*, stricter check on top of it: once the user has picked a specific
 * prop firm or broker in the account picker, the uploaded file must actually look like that
 * firm's export, not just "a" trade CSV. That's what stops someone from loading an IC Markets
 * MT4 statement onto an account they tagged as Interactive Brokers, or a broker CSV onto an
 * account flagged as a prop firm (and vice versa).
 *
 * Matching is done by platform, not by individual firm, because most retail brokers and prop
 * firms resell one of a handful of underlying platforms and their exports are byte-for-byte the
 * same shape as everyone else on that platform:
 *   - "mt"      MetaTrader 4/5 statement or deal-history export (Exness, IC Markets, XM, FXTM,
 *               Tickmill, FTMO, MyForexFunds, The5ers, FundedNext, Funding Pips, Alpha Capital, ...)
 *   - "ctrader" cTrader trade-history export (Pepperstone and other cTrader-enabled brokers)
 *   - "ib"      Interactive Brokers activity/flex statement (Trades section)
 *   - "generic" Platform has its own proprietary export (OANDA, IG, XTB, TopStep, ...) that we
 *               don't hard-lock on since we can't verify its exact column spelling with
 *               confidence — these fall back to the universal parser's own validation only.
 *
 * If you're integrating a firm whose export format you *can* confirm precisely, add a "generic"
 * -> new platform entry here with its real column names rather than guessing.
 */

import { extractCsvHeaders } from "./trade";
import { findFirm, type AccountKind, type Platform } from "./firms";

type PlatformSignature = {
  /** Shown in the rejection message, e.g. "MT4/MT5 statement". */
  label: string;
  /** Example of the platform's own column names, shown to help the user find the right export. */
  sampleColumns: string;
  /** At least one of these normalised (lowercase, no punctuation) header substrings must be present. */
  markers: string[];
};

const PLATFORM_SIGNATURES: Partial<Record<Platform, PlatformSignature>> = {
  mt: {
    label: "MT4/MT5 statement",
    sampleColumns: "Ticket, Open Time, Type, Size, Item, S/L, T/P, Close Time, Commission, Swap, Profit",
    markers: ["ticket", "deal", "swap", "sl", "tp"],
  },
  ctrader: {
    label: "cTrader trade history",
    sampleColumns: "Position ID, Symbol, Direction, Entry Price, Entry Time, Closing Price, Closing Time, Net Profit",
    markers: ["positionid", "entryprice", "entrytime", "closingprice", "closingtime", "netprofit"],
  },
  ib: {
    label: "Interactive Brokers activity statement",
    sampleColumns: "Symbol, Date/Time, Quantity, T. Price, C. Price, Proceeds, Comm/Fee, Realized P/L",
    markers: ["tprice", "cprice", "proceeds", "commfee", "realizedpl"],
  },
};

export type FirmCsvCheck = { ok: true } | { ok: false; reason: string };

/**
 * Checks that a CSV's header row matches the export shape expected for the given firm name +
 * account kind. Unknown / custom firm names are always accepted here (nothing to check them
 * against) — this only blocks a *known* firm/platform mismatch.
 */
export function checkFirmCsv(csvText: string, firmName: string, kind: AccountKind): FirmCsvCheck {
  const firm = findFirm(firmName);
  if (!firm) return { ok: true }; // custom / typed-in firm — no known template to enforce

  if (firm.kind !== kind) {
    return {
      ok: false,
      reason: `${firm.name} is a ${firm.kind === "prop" ? "prop firm" : "broker"} — switch the account type back to match before importing.`,
    };
  }

  const signature = PLATFORM_SIGNATURES[firm.platform];
  if (!signature) return { ok: true }; // "generic" platform — no verified template to lock to

  const headers = extractCsvHeaders(csvText);
  if (!headers.length) return { ok: true }; // let the universal parser report the empty-file error

  const matches = signature.markers.some((marker) => headers.some((h) => h.includes(marker)));
  if (matches) return { ok: true };

  return {
    ok: false,
    reason: `This doesn't look like a ${firm.name} export. ${firm.name} accounts use a ${signature.label} — expected columns like ${signature.sampleColumns}.`,
  };
}
