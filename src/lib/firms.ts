/**
 * Single source of truth for the known prop firms / brokers offered in the account-type
 * pickers, plus which trading platform each one issues its CSV exports from. The CSV
 * template lock in `csvTemplates.ts` keys off `platform`, so this is the one place to
 * touch when adding a firm or correcting which platform it runs on.
 */

export type AccountKind = "prop" | "broker";

/** Platforms we recognise a distinct CSV export shape for. "generic" = no strict lock. */
export type Platform = "mt" | "ctrader" | "ib" | "generic";

export type FirmOption = {
  name: string;
  kind: AccountKind;
  platform: Platform;
  /** short mark shown in the icon bubble, e.g. initials */
  mark: string;
  /** tailwind gradient classes for the icon bubble */
  color: string;
};

export const PROP_FIRMS: FirmOption[] = [
  { name: "FTMO", kind: "prop", platform: "mt", mark: "FT", color: "from-sky-400 to-blue-600" },
  { name: "MyForexFunds", kind: "prop", platform: "mt", mark: "MF", color: "from-emerald-400 to-teal-600" },
  { name: "The5ers", kind: "prop", platform: "mt", mark: "5", color: "from-violet-400 to-purple-600" },
  { name: "TopStep", kind: "prop", platform: "generic", mark: "TS", color: "from-orange-400 to-red-500" },
  { name: "FundedNext", kind: "prop", platform: "mt", mark: "FN", color: "from-cyan-400 to-sky-600" },
  { name: "Funding Pips", kind: "prop", platform: "mt", mark: "FP", color: "from-pink-400 to-rose-600" },
  { name: "Alpha Capital", kind: "prop", platform: "mt", mark: "AC", color: "from-amber-400 to-orange-600" },
];

export const BROKERS: FirmOption[] = [
  { name: "Exness", kind: "broker", platform: "mt", mark: "EX", color: "from-yellow-400 to-amber-600" },
  { name: "IC Markets", kind: "broker", platform: "mt", mark: "IC", color: "from-blue-400 to-indigo-600" },
  { name: "OANDA", kind: "broker", platform: "generic", mark: "OA", color: "from-green-400 to-emerald-600" },
  { name: "Interactive Brokers", kind: "broker", platform: "ib", mark: "IB", color: "from-red-400 to-rose-600" },
  { name: "Pepperstone", kind: "broker", platform: "ctrader", mark: "PS", color: "from-lime-400 to-green-600" },
  { name: "IG", kind: "broker", platform: "generic", mark: "IG", color: "from-indigo-400 to-violet-600" },
  { name: "XM", kind: "broker", platform: "mt", mark: "XM", color: "from-teal-400 to-cyan-600" },
  { name: "FXTM", kind: "broker", platform: "mt", mark: "FX", color: "from-fuchsia-400 to-purple-600" },
  { name: "Tickmill", kind: "broker", platform: "mt", mark: "TM", color: "from-sky-400 to-cyan-600" },
  { name: "XTB", kind: "broker", platform: "generic", mark: "XT", color: "from-rose-400 to-pink-600" },
];

export const ALL_FIRMS: FirmOption[] = [...PROP_FIRMS, ...BROKERS];

export function firmsForKind(kind: AccountKind): FirmOption[] {
  return kind === "prop" ? PROP_FIRMS : BROKERS;
}

/** Look up a known firm by name (case-insensitive). Undefined for custom/typed-in names. */
export function findFirm(name: string): FirmOption | undefined {
  const q = name.trim().toLowerCase();
  return ALL_FIRMS.find((f) => f.name.toLowerCase() === q);
}

export function iconFor(name: string): FirmOption {
  const hit = findFirm(name);
  if (hit) return hit;
  const initials = name.trim().slice(0, 2).toUpperCase() || "?";
  return { name, kind: "broker", platform: "generic", mark: initials, color: "from-neutral-400 to-neutral-600" };
}
