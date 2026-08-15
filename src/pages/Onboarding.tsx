import { useState, type FormEvent } from "react";
import { Navigate } from "react-router-dom";
import { LineChart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AccountTypeToggle } from "@/components/AccountTypeToggle";
import { BrokerPicker } from "@/components/BrokerPicker";
import { ThemeToggle } from "@/components/AppShell";
import { useAuth } from "@/lib/auth";
import { useStore } from "@/lib/store";
import { usePageTitle } from "@/hooks/use-page-title";

const CURRENCIES = ["USD", "EUR", "GBP", "AUD", "CAD"];

export function OnboardingPage() {
  usePageTitle("Set up your account");
  const { user, hydrated: authHydrated } = useAuth();
  const { state, hydrated: storeHydrated, update } = useStore();

  const [accountType, setAccountType] = useState<"prop" | "broker">(state.profile.accountType);
  const [platform, setPlatform] = useState(state.profile.accountType === "prop" ? "" : state.profile.platform);
  const [accountSize, setAccountSize] = useState(String(state.profile.accountSize));
  const [currency, setCurrency] = useState(state.profile.currency);
  const [riskPerTrade, setRiskPerTrade] = useState(String(state.profile.riskPerTrade));
  const [error, setError] = useState<string | null>(null);

  if (!authHydrated || !storeHydrated) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (state.onboarded) return <Navigate to="/" replace />;

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedPlatform = platform.trim();
    if (!trimmedPlatform) {
      setError(accountType === "prop" ? "Enter your prop firm name." : "Enter your broker name.");
      return;
    }
    const size = Number(accountSize);
    if (!accountSize || Number.isNaN(size) || size <= 0) {
      setError("Enter a valid starting balance.");
      return;
    }
    const risk = Number(riskPerTrade);
    if (riskPerTrade === "" || Number.isNaN(risk) || risk < 0) {
      setError("Enter a valid risk per trade.");
      return;
    }

    update({
      onboarded: true,
      profile: {
        ...state.profile,
        name: user.name,
        accountType,
        platform: trimmedPlatform,
        accountSize: size,
        currency,
        riskPerTrade: risk,
        challenge: accountType === "prop" ? state.profile.challenge : null,
      },
    });
  };

  return (
    <div className="relative grid min-h-screen place-items-center bg-background px-4 py-10">
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-md">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-primary/15 ring-1 ring-primary/30">
            <LineChart className="h-6 w-6 text-primary" strokeWidth={2.5} />
          </div>
          <div>
            <p className="font-display text-xl font-bold tracking-tight">
              Welcome, {user.name.split(" ")[0]}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Tell us about your account to set up your dashboard
            </p>
          </div>
        </div>

        <div className="panel p-6">
          <form className="space-y-5" onSubmit={onSubmit}>
            <div className="space-y-2">
              <Label>Account type</Label>
              <AccountTypeToggle
                value={accountType}
                onChange={(v) => {
                  setAccountType(v);
                  // switching type invalidates a firm picked for the other list
                  setPlatform("");
                }}
              />
            </div>

            <div className="space-y-1.5">
              <Label>{accountType === "prop" ? "Prop firm" : "Broker"}</Label>
              <BrokerPicker kind={accountType} value={platform} onChange={setPlatform} />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="accountSize">Starting balance</Label>
                <Input
                  id="accountSize"
                  type="number"
                  min="0"
                  step="1"
                  value={accountSize}
                  onChange={(e) => setAccountSize(e.target.value)}
                  placeholder="100000"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="currency">Currency</Label>
                <select
                  id="currency"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="flex h-9 w-full rounded-lg border border-input bg-surface-2/40 px-3 text-sm shadow-sm focus:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="risk">Risk per trade (%)</Label>
              <Input
                id="risk"
                type="number"
                min="0"
                step="0.05"
                value={riskPerTrade}
                onChange={(e) => setRiskPerTrade(e.target.value)}
                placeholder="0.75"
              />
            </div>

            {error && (
              <p className="rounded-lg border border-loss/40 bg-loss/10 px-3 py-2 text-sm text-loss">
                {error}
              </p>
            )}

            <Button type="submit" className="w-full">
              Continue to dashboard
            </Button>
          </form>

          <p className="mt-4 text-center text-xs text-muted-foreground">
            You can change any of this later in Settings.
          </p>
        </div>
      </div>
    </div>
  );
}
