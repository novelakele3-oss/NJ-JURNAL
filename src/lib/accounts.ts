import { useMemo } from "react";
import { analyze } from "./analytics";
import { useStore, type Profile } from "./store";
import type { Trade } from "./trade";
import type { AccountKind } from "./firms";

export type AccountStatus = "active" | "paused" | "passed" | "breached";

export type Account = {
  id: string;
  name: string;
  broker: string;
  /** Prop firm vs personal broker — drives which firm list and CSV template apply to this account. */
  accountType: AccountKind;
  currency: string;
  /** Starting / funded balance. */
  accountSize: number;
  /** Current equity (balance + floating P&L). */
  equity: number;
  /** Dollar value currently at risk in open positions. */
  openExposure: number;
  status: AccountStatus;
  /** Closed trades for this account — the basis for the profit-consistency check. */
  trades: Trade[];
};

/** Sum of equity across accounts, active ones only by default. */
export function totalEquity(accounts: Account[], activeOnly = true): number {
  return accounts
    .filter((a) => !activeOnly || a.status === "active")
    .reduce((sum, a) => sum + a.equity, 0);
}

/** Sum of open exposure across accounts, active ones only by default. */
export function totalExposure(accounts: Account[], activeOnly = true): number {
  return accounts
    .filter((a) => !activeOnly || a.status === "active")
    .reduce((sum, a) => sum + a.openExposure, 0);
}

/** Open exposure as a percentage of an account's current equity, clamped to [0, 100]. */
export function exposurePct(account: Pick<Account, "equity" | "openExposure">): number {
  if (account.equity <= 0) return 0;
  return Math.max(0, Math.min(100, (account.openExposure / account.equity) * 100));
}

/** Wraps the user's real profile + trades as the primary account in a multi-account view. */
export function buildPrimaryAccount(profile: Profile, trades: Trade[], equity: number): Account {
  const closedPnl = trades.reduce((sum, t) => sum + t.profit, 0);
  // Open exposure isn't tracked separately from closed trades yet, so approximate it from
  // planned per-trade risk — good enough for an at-a-glance exposure bar.
  const openExposure = Math.max(0, equity * (profile.riskPerTrade / 100) * 2);
  return {
    id: "primary",
    name: profile.platform || "Main account",
    // the actual firm name (not just "Prop firm"/"Broker") so CSV-template matching on import
    // can look it up against the known firm list.
    broker: profile.platform || (profile.accountType === "prop" ? "Prop firm" : "Broker"),
    accountType: profile.accountType,
    currency: profile.currency,
    accountSize: profile.accountSize,
    equity,
    openExposure,
    status: closedPnl <= -profile.accountSize * 0.1 ? "breached" : "active",
    trades,
  };
}

/**
 * The full accounts list — the user's real primary account plus any accounts
 * they've manually connected via "Add account". A brand-new signup has just
 * the one primary account (broker or prop firm, whichever they picked during
 * onboarding); accounts only multiply when the user explicitly adds more, and
 * those stay exactly as the user left them on every later login.
 */
export function useAccounts(): Account[] {
  const { state } = useStore();
  const equity = useMemo(
    () => analyze(state.trades, state.profile.accountSize).equity,
    [state.trades, state.profile.accountSize],
  );
  return useMemo(() => {
    const primary = buildPrimaryAccount(state.profile, state.trades, equity);
    return [...state.manualAccounts, primary].filter(
      (acc) => !state.removedAccountIds.includes(acc.id),
    );
  }, [state.profile, state.trades, equity, state.removedAccountIds, state.manualAccounts]);
}

/**
 * The account currently in scope, plus the full list and a setter. Dashboard, Analytics,
 * Calendar, and Settings all read/write through this so switching accounts in the picker
 * (sidebar, or Settings) re-scopes every page to that account's trades, size, and broker.
 */
export function useActiveAccount(): {
  accounts: Account[];
  active: Account;
  isPrimary: boolean;
  setActiveAccount: (id: string) => void;
} {
  const { state, setActiveAccount } = useStore();
  const accounts = useAccounts();
  const active =
    accounts.find((acc) => acc.id === state.activeAccountId) ??
    accounts.find((acc) => acc.id === "primary") ??
    accounts[0];
  return { accounts, active, isPrimary: active.id === "primary", setActiveAccount };
}
