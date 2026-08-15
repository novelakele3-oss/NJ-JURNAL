import { useRef, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, UploadCloud, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { AccountTypeToggle } from "@/components/AccountTypeToggle";
import { BrokerPicker } from "@/components/BrokerPicker";
import { parseCSV, diagnoseCSV, type Trade } from "@/lib/trade";
import { checkFirmCsv } from "@/lib/csvTemplates";
import { useStore } from "@/lib/store";
import type { Account, AccountStatus } from "@/lib/accounts";

const CURRENCIES = ["USD", "EUR", "GBP", "AUD", "CAD"];

type Step = "details" | "import";

const initialDetails = {
  accountType: "prop" as "prop" | "broker",
  broker: "",
  name: "",
  accountSize: "100000",
  currency: "USD",
};

export function AddAccountDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const { addAccount } = useStore();
  const [step, setStep] = useState<Step>("details");
  const [details, setDetails] = useState(initialDetails);
  const [error, setError] = useState<string | null>(null);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [csvText, setCsvText] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const resetAndClose = () => {
    setStep("details");
    setDetails(initialDetails);
    setTrades([]);
    setCsvText("");
    setError(null);
    onOpenChange(false);
  };

  const goToImport = () => {
    setError(null);
    if (!details.broker.trim()) {
      setError(details.accountType === "prop" ? "Pick or enter a prop firm." : "Pick or enter a broker.");
      return;
    }
    const size = Number(details.accountSize);
    if (!details.accountSize || Number.isNaN(size) || size <= 0) {
      setError("Enter a valid starting balance.");
      return;
    }
    setStep("import");
  };

  const ingestCSV = (csv: string) => {
    const firmCheck = checkFirmCsv(csv, details.broker, details.accountType);
    if (!firmCheck.ok) {
      toast.error(firmCheck.reason);
      return;
    }
    const parsed = parseCSV(csv);
    if (!parsed.length) {
      toast.error(diagnoseCSV(csv) ?? "No valid rows found. Check the headers and date format.");
      return;
    }
    setTrades(parsed);
    toast.success(`Loaded ${parsed.length} trades for this account`);
  };

  const finish = () => {
    const size = Number(details.accountSize);
    const closedPnl = trades.reduce((sum, t) => sum + t.profit, 0);
    const equity = Math.max(0, size + closedPnl);
    const status: AccountStatus = closedPnl <= -size * 0.1 ? "breached" : "active";

    const account: Account = {
      id: `acc-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name: details.name.trim() || details.broker,
      broker: details.broker,
      accountType: details.accountType,
      currency: details.currency,
      accountSize: size,
      equity,
      openExposure: 0,
      status,
      trades,
    };

    addAccount(account);
    toast.success(`${account.name} added to your accounts`);
    resetAndClose();
  };

  return (
    <Dialog open={open} onOpenChange={(v) => (v ? onOpenChange(v) : resetAndClose())}>
      <DialogContent className="max-w-xl">
        {step === "details" ? (
          <>
            <DialogHeader>
              <DialogTitle className="font-display flex items-center gap-2">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary/12 text-primary ring-1 ring-primary/25">
                  <Wallet className="h-4 w-4" strokeWidth={2.2} />
                </span>
                Add account
              </DialogTitle>
              <DialogDescription>
                Connect another prop-firm or broker account to your accounts dashboard.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Account type</Label>
                <AccountTypeToggle
                  value={details.accountType}
                  onChange={(accountType) =>
                    // switching type invalidates any firm already picked for the other list —
                    // reset it so the CSV template check downstream always matches what's shown
                    setDetails((d) => ({ ...d, accountType, broker: "" }))
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label>{details.accountType === "prop" ? "Prop firm" : "Broker"}</Label>
                <BrokerPicker
                  kind={details.accountType}
                  value={details.broker}
                  onChange={(broker) =>
                    setDetails((d) => ({ ...d, broker, name: d.name || broker }))
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="add-acc-name">Account name</Label>
                <Input
                  id="add-acc-name"
                  value={details.name}
                  onChange={(e) => setDetails((d) => ({ ...d, name: e.target.value }))}
                  placeholder={details.broker ? `${details.broker} account` : "e.g. FTMO Swing 100k"}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="add-acc-size">Starting balance</Label>
                  <Input
                    id="add-acc-size"
                    type="number"
                    min="0"
                    step="1"
                    value={details.accountSize}
                    onChange={(e) => setDetails((d) => ({ ...d, accountSize: e.target.value }))}
                    placeholder="100000"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="add-acc-currency">Currency</Label>
                  <select
                    id="add-acc-currency"
                    value={details.currency}
                    onChange={(e) => setDetails((d) => ({ ...d, currency: e.target.value }))}
                    className="flex h-9 w-full rounded-lg border border-input bg-surface-2/40 px-3 text-sm shadow-sm focus:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  >
                    {CURRENCIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>

              {error && (
                <p className="rounded-lg border border-loss/40 bg-loss/10 px-3 py-2 text-sm text-loss">
                  {error}
                </p>
              )}
            </div>

            <DialogFooter>
              <Button variant="ghost" onClick={resetAndClose}>
                Cancel
              </Button>
              <Button onClick={goToImport}>Continue</Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="font-display">Import trade history</DialogTitle>
              <DialogDescription>
                Optional — drop a CSV export for {details.name.trim() || details.broker} to seed its
                equity and stats, or skip and add it empty.
              </DialogDescription>
            </DialogHeader>

            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="group press flex w-full flex-col items-center gap-2 rounded-2xl border border-dashed border-border bg-surface-2/40 px-6 py-8 text-center transition-all duration-200 hover:border-primary/50 hover:bg-primary/5"
            >
              <UploadCloud className="h-7 w-7 text-primary transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:-translate-y-1" />
              <span className="text-sm font-medium">
                {trades.length ? `${trades.length} trades loaded — choose a different file` : "Choose a CSV file"}
              </span>
              <span className="text-xs text-muted-foreground">
                Must be a {details.broker || (details.accountType === "prop" ? "prop firm" : "broker")} export —
                symbol, type, lots, open/close price, open/close time, profit
              </span>
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) ingestCSV(await f.text());
                e.target.value = "";
              }}
            />

            <div className="space-y-1.5">
              <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">or paste CSV</p>
              <Textarea
                rows={6}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                placeholder="symbol,type,lots,..."
              />
            </div>

            <DialogFooter className="flex items-center justify-between sm:justify-between">
              <Button variant="ghost" onClick={() => setStep("details")}>
                <ArrowLeft className="h-4 w-4" /> Back
              </Button>
              <div className="flex gap-2">
                {csvText.trim() && (
                  <Button variant="outline" onClick={() => ingestCSV(csvText)}>
                    Load pasted rows
                  </Button>
                )}
                <Button onClick={finish}>
                  {trades.length ? "Add account" : "Skip & add account"}
                </Button>
              </div>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
