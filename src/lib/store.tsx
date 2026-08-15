import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Direction, Session, Trade } from "./trade";
import type { ChallengeConfig } from "./analytics";
import type { Account } from "./accounts";
import { useAuth } from "./auth";


export type JournalEntry = {
  id: string;
  date: string;
  title: string;
  body: string;
  mood: number;
  lessons: string;
  tags: string[];
};

/** Broad trading cadence the trader identifies with — informs how the workspace talks to them. */
export type TradingStyle = "scalper" | "day-trader" | "swing-trader" | "position-trader" | "algo-systematic";

export type ExperienceLevel = "beginner" | "intermediate" | "advanced" | "professional";

export type Profile = {
  name: string;
  accountType: "prop" | "broker";
  platform: string;
  accountSize: number;
  currency: string;
  pairs: string[];
  riskPerTrade: number;
  challenge: ChallengeConfig | null;
  tradingStyle: TradingStyle;
  experienceLevel: ExperienceLevel;
};

export type Rule = { id: string; text: string; active: boolean };

export type RiskPreferences = {
  maxDailyLossPct: number;
  maxWeeklyLossPct: number;
  /** Hard ceiling on max drawdown before the app flags the account as breached. */
  maxDrawdownPct: number;
  /** Hard ceiling on risk-per-trade — distinct from `profile.riskPerTrade`, which is the default used to size a trade. */
  maxRiskPct: number;
  /** Consecutive losing trades allowed before the app warns to stop trading. */
  maxConsecutiveLosses: number;
  /** Trades allowed in a single day before the app warns to stop trading. */
  maxTradesPerDay: number;
  maxOpenPositions: number;
  positionSizing: "fixed" | "percent-equity" | "volatility";
  warnOnBreach: boolean;
};

export type NotificationPreferences = {
  tradeAlerts: boolean;
  dailySummary: boolean;
  riskBreachAlerts: boolean;
  weeklyReport: boolean;
  soundEnabled: boolean;
};

export type SecurityPreferences = {
  requireConfirmOnDelete: boolean;
  maskAccountBalances: boolean;
  autoLockMinutes: number;
};

export type AdvancedPreferences = {
  developerMode: boolean;
  experimentalCharts: boolean;
  compactTables: boolean;
};

export type BackupPreferences = {
  backupReminders: boolean;
  reminderFrequencyDays: number;
};

/** How a default trade would be placed — not tracked on logged trades today, only used to pre-fill intent. */
export type OrderType = "market" | "limit" | "stop" | "stop-limit";

/**
 * Defaults applied when starting a new trade — pre-fills the parts of the trade-logging flow
 * that tend to repeat for a given trader (same direction bias, same session, same playbook).
 */
export type TradeDefaults = {
  timeframe: string;
  direction: Direction;
  orderType: OrderType;
  session: Session;
  targetRR: number;
  strategy: string;
  setup: string;
  tags: string[];
};

export type Preferences = {
  risk: RiskPreferences;
  notifications: NotificationPreferences;
  security: SecurityPreferences;
  advanced: AdvancedPreferences;
  backup: BackupPreferences;
  tradeDefaults: TradeDefaults;
};

export const DEFAULT_PREFERENCES: Preferences = {
  risk: {
    maxDailyLossPct: 5,
    maxWeeklyLossPct: 10,
    maxDrawdownPct: 10,
    maxRiskPct: 2,
    maxConsecutiveLosses: 4,
    maxTradesPerDay: 6,
    maxOpenPositions: 3,
    positionSizing: "percent-equity",
    warnOnBreach: true,
  },
  notifications: {
    tradeAlerts: true,
    dailySummary: true,
    riskBreachAlerts: true,
    weeklyReport: false,
    soundEnabled: true,
  },
  security: {
    requireConfirmOnDelete: true,
    maskAccountBalances: false,
    autoLockMinutes: 0,
  },
  advanced: {
    developerMode: false,
    experimentalCharts: false,
    compactTables: false,
  },
  backup: {
    backupReminders: true,
    reminderFrequencyDays: 7,
  },
  tradeDefaults: {
    timeframe: "15m",
    direction: "buy",
    orderType: "market",
    session: "London",
    targetRR: 2,
    strategy: "",
    setup: "",
    tags: [],
  },
};

export type State = {
  onboarded: boolean;
  profile: Profile;
  trades: Trade[];
  entries: JournalEntry[];
  rules: Rule[];
  /** IDs of connected accounts the user has removed from the accounts dashboard. */
  removedAccountIds: string[];
  /** Accounts the user manually connected via "Add account", newest first. */
  manualAccounts: Account[];
  /** The account currently in scope — drives Dashboard, Analytics, Calendar, and Settings. */
  activeAccountId: string;
  /** Non-trading app preferences — risk guardrails, notifications, security, advanced, backup. */
  preferences: Preferences;
};

/**
 * Journal state is scoped per signed-in email, not shared globally — each
 * account keeps its own trades, journal, and connected accounts, and a
 * brand-new email always starts from a clean `defaultState()`. `LEGACY_KEY`
 * is the old single, unscoped key this app used before per-user storage
 * existed; it's migrated once (to whichever user is signed in when it's
 * first seen) and then removed so it never leaks into a different email.
 */
const LEGACY_KEY = "tjp_state_v1";
export function keyFor(email: string | null): string {
  return email ? `tjp_state_v1:${email.trim().toLowerCase()}` : "tjp_state_v1:guest";
}

export const DEFAULT_PROFILE: Profile = {
  name: "Trader",
  accountType: "prop",
  platform: "FTMO",
  accountSize: 100000,
  currency: "USD",
  pairs: ["XAUUSD", "NAS100", "EURUSD"],
  riskPerTrade: 0.75,
  tradingStyle: "day-trader",
  experienceLevel: "intermediate",
  challenge: {
    enabled: true,
    propFirm: "FTMO",
    challengeName: "Standard Challenge",
    phase: "Phase 1",
    startingBalance: 100000,
    profitTargetPct: 10,
    dailyLossPct: 5,
    maxDrawdownPct: 10,
    minTradingDays: 4,
    startDate: "",
    endDate: "",
  },
};

const DEFAULT_RULES: Rule[] = [
  { id: "r1", text: "Setup is in my playbook", active: true },
  { id: "r2", text: "Risk ≤ planned % of account", active: true },
  { id: "r3", text: "No trading during high-impact news", active: true },
  { id: "r4", text: "Stop loss set before entry", active: true },
  { id: "r5", text: "Max 3 trades per session", active: true },
];

const defaultState = (): State => ({
  onboarded: false,
  profile: DEFAULT_PROFILE,
  trades: [],
  entries: [
    {
      id: "j1",
      date: new Date().toISOString().slice(0, 10),
      title: "Weekly review — process over outcome",
      body: "Best trades came from waiting for the London sweep and reacting, not predicting. Two losses were both revenge entries within 10 minutes of a stop out.",
      mood: 4,
      lessons: "Hard stop for the session after two consecutive losses.",
      tags: ["review", "discipline"],
    },
  ],
  rules: DEFAULT_RULES,
  removedAccountIds: [],
  manualAccounts: [],
  activeAccountId: "primary",
  preferences: DEFAULT_PREFERENCES,
});

type Ctx = {
  state: State;
  hydrated: boolean;
  update: (patch: Partial<State>) => void;
  addTrades: (t: Trade[]) => void;
  upsertTrade: (t: Trade) => void;
  removeTrade: (id: string) => void;
  upsertEntry: (e: JournalEntry) => void;
  removeEntry: (id: string) => void;
  removeAccount: (id: string) => void;
  /** Adds a manually-connected account to the front of the accounts dashboard. */
  addAccount: (account: Account) => void;
  /** Patches a manually-connected account's editable fields (broker, name, size, currency). */
  updateAccount: (id: string, patch: Partial<Pick<Account, "name" | "broker" | "accountSize" | "currency">>) => void;
  /** Switches which account the Dashboard, Analytics, Calendar, and Settings pages scope to. */
  setActiveAccount: (id: string) => void;
  reset: () => void;
  clearTrades: () => void;
  /** Restores risk, notifications, security, advanced, backup, and trade-default preferences to their built-in values. Profile, trades, and journal are unaffected. */
  resetPreferences: () => void;
  /** Most destructive local action: erases this account's saved data from localStorage and returns the in-memory state to a clean default. Callers should also sign the user out. */
  deleteLocalData: () => void;
};

const StoreContext = createContext<Ctx | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const { user, hydrated: authHydrated } = useAuth();
  const [state, setState] = useState<State>(defaultState);
  const [hydrated, setHydrated] = useState(false);
  // Tracks which storage key the current `state` belongs to, so the save
  // effect below never writes a just-loaded account's data under a
  // different (e.g. previous) user's key during the switch.
  const storageKeyRef = useRef<string>(keyFor(null));

  useEffect(() => {
    // Wait for auth to finish restoring its own session before loading —
    // otherwise this would briefly load under the "guest" key and then
    // reload again once `user` resolves.
    if (!authHydrated) return;
    const key = keyFor(user?.email ?? null);
    storageKeyRef.current = key;
    try {
      let raw = localStorage.getItem(key);
      if (!raw) {
        // First time this key has ever been used: one-time adoption of any
        // pre-per-user data, so an existing tester's account isn't wiped by
        // this change. This only ever fires once — the legacy key is
        // removed immediately after — so a genuinely new email always
        // lands on a clean defaultState() instead.
        const legacy = localStorage.getItem(LEGACY_KEY);
        if (legacy) {
          raw = legacy;
          localStorage.removeItem(LEGACY_KEY);
        }
      }
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<State>;
        const base = defaultState();
        setState({
          ...base,
          ...parsed,
          // Shallow-merged one level deep so a profile/preferences slice saved before a new
          // field existed (trading style, trade defaults, …) still picks up that field's
          // default instead of coming back `undefined`.
          profile: {
            ...base.profile,
            ...parsed.profile,
            // Deep-merged so a challenge saved before a new rule field existed (prop firm name,
            // starting balance, start/end dates, …) still picks up that field's default instead
            // of coming back `undefined`.
            challenge: parsed.profile?.challenge
              ? { ...base.profile.challenge, ...parsed.profile.challenge }
              : base.profile.challenge,
          },
          preferences: {
            risk: { ...base.preferences.risk, ...parsed.preferences?.risk },
            notifications: { ...base.preferences.notifications, ...parsed.preferences?.notifications },
            security: { ...base.preferences.security, ...parsed.preferences?.security },
            advanced: { ...base.preferences.advanced, ...parsed.preferences?.advanced },
            backup: { ...base.preferences.backup, ...parsed.preferences?.backup },
            tradeDefaults: { ...base.preferences.tradeDefaults, ...parsed.preferences?.tradeDefaults },
          },
        });
      } else {
        setState(defaultState());
      }
    } catch {
      setState(defaultState());
    }
    setHydrated(true);
  }, [authHydrated, user?.email]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(storageKeyRef.current, JSON.stringify(state));
    } catch {
      /* quota */
    }
  }, [state, hydrated]);

  const update = useCallback((patch: Partial<State>) => setState((s) => ({ ...s, ...patch })), []);

  const value = useMemo<Ctx>(
    () => ({
      state,
      hydrated,
      update,
      addTrades: (t) =>
        setState((s) => {
          const ids = new Set(s.trades.map((x) => x.id));
          return { ...s, trades: [...s.trades, ...t.filter((x) => !ids.has(x.id))] };
        }),
      upsertTrade: (t) =>
        setState((s) => ({
          ...s,
          trades: s.trades.some((x) => x.id === t.id)
            ? s.trades.map((x) => (x.id === t.id ? t : x))
            : [...s.trades, t],
        })),
      removeTrade: (id) => setState((s) => ({ ...s, trades: s.trades.filter((t) => t.id !== id) })),
      upsertEntry: (e) =>
        setState((s) => ({
          ...s,
          entries: s.entries.some((x) => x.id === e.id)
            ? s.entries.map((x) => (x.id === e.id ? e : x))
            : [e, ...s.entries],
        })),
      removeEntry: (id) => setState((s) => ({ ...s, entries: s.entries.filter((e) => e.id !== id) })),
      removeAccount: (id) =>
        setState((s) => {
          const next = s.manualAccounts.some((a) => a.id === id)
            ? { ...s, manualAccounts: s.manualAccounts.filter((a) => a.id !== id) }
            : s.removedAccountIds.includes(id)
              ? s
              : { ...s, removedAccountIds: [...s.removedAccountIds, id] };
          // Removing the account currently in scope falls back to the primary account.
          return next.activeAccountId === id ? { ...next, activeAccountId: "primary" } : next;
        }),
      addAccount: (account) =>
        setState((s) => ({ ...s, manualAccounts: [account, ...s.manualAccounts] })),
      updateAccount: (id, patch) =>
        setState((s) => ({
          ...s,
          manualAccounts: s.manualAccounts.map((a) => (a.id === id ? { ...a, ...patch } : a)),
        })),
      setActiveAccount: (id) => setState((s) => ({ ...s, activeAccountId: id })),
      reset: () => setState(defaultState()),
      clearTrades: () => setState((s) => ({ ...s, trades: [] })),
      resetPreferences: () => setState((s) => ({ ...s, preferences: DEFAULT_PREFERENCES })),
      deleteLocalData: () => {
        try {
          localStorage.removeItem(storageKeyRef.current);
        } catch {
          /* storage unavailable */
        }
        setState(defaultState());
      },
    }),
    [state, hydrated, update],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
