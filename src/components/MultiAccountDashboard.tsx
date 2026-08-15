import { useState } from "react";
import { AlertTriangle, CheckCircle2, Layers, Trash2, Wallet } from "lucide-react";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { money, pct, signed } from "@/lib/analytics";
import { exposurePct, totalEquity, totalExposure, type Account, type AccountStatus } from "@/lib/accounts";
import { evaluateProfitConsistency } from "@/lib/profit-consistency";
import { cn } from "@/lib/utils";
import { DeleteAccountDialog } from "@/components/DeleteAccountDialog";

const STATUS_STYLE: Record<AccountStatus, string> = {
  active: "border-profit/40 bg-profit/10 text-profit",
  paused: "border-border bg-accent/50 text-muted-foreground",
  passed: "border-primary/40 bg-primary/10 text-primary",
  breached: "border-loss/40 bg-loss/10 text-loss",
};

/** Bar color band for a 0–100 exposure/utilization percentage. */
function exposureBarClass(value: number) {
  return cn("h-2", value > 70 ? "[&>div]:bg-loss" : value > 40 ? "[&>div]:bg-primary" : "[&>div]:bg-profit");
}

export function MultiAccountDashboard({
  accounts,
  activeId,
  onSelectAccount,
  onRemoveAccount,
}: {
  accounts: Account[];
  /** The account currently in scope, so its card can be highlighted. */
  activeId?: string;
  /** Called with an account's id when the user taps its card — switches the
   *  Dashboard/Analytics/Calendar/Settings scope to that account. */
  onSelectAccount?: (id: string) => void;
  /** Called with the account id once the user has typed its name to confirm removal. */
  onRemoveAccount?: (id: string) => void;
}) {
  const active = accounts.filter((a) => a.status === "active");
  const equity = totalEquity(accounts);
  const exposure = totalExposure(accounts);
  const fundedSize = active.reduce((sum, a) => sum + a.accountSize, 0);
  const blendedExposurePct = equity > 0 ? Math.min(100, (exposure / equity) * 100) : 0;
  const [pendingDelete, setPendingDelete] = useState<Account | null>(null);

  return (
    <div className="space-y-4">
      <Card className="panel border-none">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary/12 text-primary ring-1 ring-primary/25">
                <Wallet className="h-4 w-4" strokeWidth={2.2} />
              </span>
              <div>
                <CardTitle className="font-display text-base font-semibold">Multi-account exposure</CardTitle>
                <CardDescription>
                  Total equity at risk across {active.length} active account{active.length === 1 ? "" : "s"}
                </CardDescription>
              </div>
            </div>
            <Badge variant="outline" className="border-border text-muted-foreground">
              {accounts.length} account{accounts.length === 1 ? "" : "s"} total
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <SummaryStat label="Total equity" value={money(equity)} />
            <SummaryStat label="Open exposure" value={money(exposure)} tone={blendedExposurePct > 60 ? "loss" : undefined} />
            <SummaryStat label="Funded size" value={money(fundedSize)} />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Exposure vs. equity</span>
              <span className="num font-medium">{pct(blendedExposurePct, 1)}</span>
            </div>
            <Progress value={blendedExposurePct} className={exposureBarClass(blendedExposurePct)} />
          </div>
        </CardContent>
      </Card>

      {accounts.length > 1 && (
        <p className="text-xs text-muted-foreground">Tap an account below to switch the dashboard to it.</p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {accounts.map((account) => (
          <AccountCard
            key={account.id}
            account={account}
            isActive={account.id === activeId}
            onSelect={onSelectAccount ? () => onSelectAccount(account.id) : undefined}
            onRemove={onRemoveAccount ? () => setPendingDelete(account) : undefined}
          />
        ))}
      </div>

      <DeleteAccountDialog
        account={pendingDelete}
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
        onConfirm={(id) => onRemoveAccount?.(id)}
      />
    </div>
  );
}

function AccountCard({
  account,
  isActive,
  onSelect,
  onRemove,
}: {
  account: Account;
  isActive?: boolean;
  onSelect?: () => void;
  onRemove?: () => void;
}) {
  const exposure = exposurePct(account);
  const growthPct = account.accountSize > 0 ? ((account.equity - account.accountSize) / account.accountSize) * 100 : 0;
  const consistency = evaluateProfitConsistency(account.trades);

  return (
    <Card
      role={onSelect ? "button" : undefined}
      tabIndex={onSelect ? 0 : undefined}
      onClick={onSelect}
      onKeyDown={
        onSelect
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelect();
              }
            }
          : undefined
      }
      className={cn(
        "panel lift flex flex-col",
        account.status === "breached" && "border-loss/40",
        isActive && "border-primary/50 ring-1 ring-primary/40",
        onSelect && "cursor-pointer",
      )}
    >
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <CardTitle className="truncate font-display text-sm font-semibold">{account.name}</CardTitle>
              {isActive && (
                <Badge variant="outline" className="shrink-0 gap-1 border-primary/40 bg-primary/10 text-[10px] text-primary">
                  <CheckCircle2 className="h-2.5 w-2.5" /> Active
                </Badge>
              )}
            </div>
            <CardDescription className="truncate">
              {account.broker} · {account.currency}
            </CardDescription>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <Badge variant="outline" className={cn("capitalize", STATUS_STYLE[account.status])}>
              {account.status}
            </Badge>
            {onRemove && account.id !== "primary" && (
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-muted-foreground hover:text-loss"
                aria-label={`Remove ${account.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onRemove();
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex-1 space-y-4">
        <div>
          <p className={cn("num text-2xl font-semibold", growthPct >= 0 ? "text-profit" : "text-loss")}>
            {money(account.equity, account.currency)}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {signed(account.equity - account.accountSize)} ({growthPct >= 0 ? "+" : ""}
            {growthPct.toFixed(1)}%) vs. {money(account.accountSize, account.currency)} funded
          </p>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">Exposure</span>
            <span className="num font-medium">
              {money(account.openExposure, account.currency)} · {pct(exposure, 0)}
            </span>
          </div>
          <Progress value={exposure} className={exposureBarClass(exposure)} />
        </div>
      </CardContent>

      <CardFooter className="flex items-center justify-between gap-2 border-t border-border/60 pt-3">
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Layers className="h-3.5 w-3.5" /> Profit consistency
        </span>
        <div className="flex gap-1.5">
          <ConsistencyBadge label="30% rule" passed={consistency.thirtyPercent.passed} />
          <ConsistencyBadge label="50% rule" passed={consistency.fiftyPercent.passed} />
        </div>
      </CardFooter>
    </Card>
  );
}

function ConsistencyBadge({ label, passed }: { label: string; passed: boolean }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "gap-1 text-[10px] font-medium",
        passed ? "border-profit/40 bg-profit/10 text-profit" : "border-loss/40 bg-loss/10 text-loss",
      )}
    >
      {passed ? <CheckCircle2 className="h-3 w-3" /> : <AlertTriangle className="h-3 w-3" />}
      {label}
    </Badge>
  );
}

function SummaryStat({ label, value, tone }: { label: string; value: string; tone?: "loss" }) {
  return (
    <div>
      <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
      <p className={cn("num mt-1 text-lg font-semibold sm:text-xl", tone === "loss" && "text-loss")}>{value}</p>
    </div>
  );
}
