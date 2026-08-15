import { LineChart, ShieldCheck, Star, User } from "lucide-react";
import { BrokerPicker } from "@/components/BrokerPicker";
import { Input } from "@/components/ui/input";
import { useActiveAccount } from "@/lib/accounts";
import { useStore, type ExperienceLevel, type Profile, type TradingStyle } from "@/lib/store";
import { Field, SelectField, SettingsCard, ToggleRow } from "../shared";
import { avatarColor, initialsFor } from "../avatar";
import { WatchlistManager } from "../WatchlistManager";

const CURRENCIES = ["USD", "EUR", "GBP", "AUD", "CAD"];

const TRADING_STYLES: { value: TradingStyle; label: string }[] = [
  { value: "scalper", label: "Scalper — seconds to minutes" },
  { value: "day-trader", label: "Day trader — intraday, flat by close" },
  { value: "swing-trader", label: "Swing trader — days to weeks" },
  { value: "position-trader", label: "Position trader — weeks to months" },
  { value: "algo-systematic", label: "Algo / systematic" },
];

const EXPERIENCE_LEVELS: { value: ExperienceLevel; label: string }[] = [
  { value: "beginner", label: "Beginner — under 1 year" },
  { value: "intermediate", label: "Intermediate — 1–3 years" },
  { value: "advanced", label: "Advanced — 3+ years" },
  { value: "professional", label: "Professional / funded" },
];

export function ProfileSection() {
  const { state, update } = useStore();
  const { accounts, active, setActiveAccount } = useActiveAccount();
  const p = state.profile;
  const setP = (patch: Partial<Profile>) => update({ profile: { ...p, ...patch } });

  return (
    <div className="space-y-4">
      <SettingsCard title="Trader profile" icon={User}>
        <div className="flex items-center gap-4">
          <span
            className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br text-base font-bold text-white shadow-sm ${avatarColor(p.name || "trader")}`}
          >
            {initialsFor(p.name)}
          </span>
          <div className="min-w-0 flex-1 space-y-1.5">
            <Field label="Display name" hint="Shown across the app — dashboard greeting, exports, and reports">
              <Input value={p.name} onChange={(e) => setP({ name: e.target.value })} placeholder="Your name" />
            </Field>
          </div>
        </div>

        <Field label="Prop firm / broker">
          <BrokerPicker kind={p.accountType} value={p.platform} onChange={(name) => setP({ platform: name })} />
        </Field>

        <ToggleRow
          icon={ShieldCheck}
          title="Prop firm account"
          description="Enables challenge objective tracking under Prop Firm / Challenge"
          checked={p.accountType === "prop"}
          onCheckedChange={(v) => setP({ accountType: v ? "prop" : "broker" })}
        />
      </SettingsCard>

      <SettingsCard
        title="Trading identity"
        hint="Helps tailor guidance and defaults to how you actually trade"
        icon={LineChart}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            label="Trading style"
            hint="Your primary approach to the market"
            value={p.tradingStyle}
            onValueChange={(v) => setP({ tradingStyle: v })}
            options={TRADING_STYLES}
          />
          <SelectField
            label="Experience level"
            hint="How long you've been trading live"
            value={p.experienceLevel}
            onValueChange={(v) => setP({ experienceLevel: v })}
            options={EXPERIENCE_LEVELS}
          />
          <SelectField
            label="Default currency"
            hint="Used for balances, P&L, and reports"
            value={p.currency}
            onValueChange={(v) => setP({ currency: v })}
            options={CURRENCIES.map((c) => ({ value: c, label: c }))}
          />
          <SelectField
            label="Default account"
            hint="Which account the app opens to across Dashboard, Analytics, and Calendar"
            value={active.id}
            onValueChange={(id) => setActiveAccount(id)}
            options={accounts.map((a) => ({ value: a.id, label: a.id === "primary" ? `${a.name} · primary` : a.name }))}
          />
        </div>
      </SettingsCard>

      <SettingsCard
        title="Watchlist"
        hint="Your favorite instruments — shown as quick picks on the Dashboard, the trade log, and the risk calculator"
        icon={Star}
      >
        <WatchlistManager value={p.pairs} onChange={(pairs) => setP({ pairs })} />
      </SettingsCard>
    </div>
  );
}
