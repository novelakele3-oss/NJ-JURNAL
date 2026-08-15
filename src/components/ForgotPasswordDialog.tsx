import { useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  ArrowLeft,
  KeyRound,
  Loader2,
  Mail,
  MonitorSmartphone,
  ShieldCheck,
  WifiOff,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { useAuth, EMAIL_RE, type AuthErrorKind } from "@/lib/auth";

type Step = "form" | "found" | "not-found" | "error";

const ERROR_ICON: Record<AuthErrorKind, typeof AlertCircle> = {
  validation: AlertCircle,
  credentials: AlertCircle,
  conflict: AlertCircle,
  storage: WifiOff,
  session: AlertCircle,
  server: AlertCircle,
};

export function ForgotPasswordDialog({
  open,
  onOpenChange,
  onBackToLogin,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onBackToLogin: () => void;
}) {
  const { checkAccountOnThisDevice } = useAuth();
  const [email, setEmail] = useState("");
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [step, setStep] = useState<Step>("form");
  const [foundName, setFoundName] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<{ message: string; kind: AuthErrorKind } | null>(null);

  // Reset all state whenever the dialog is closed, so it opens fresh next time.
  useEffect(() => {
    if (!open) {
      const t = window.setTimeout(() => {
        setEmail("");
        setTouched(false);
        setSubmitting(false);
        setStep("form");
        setFoundName(null);
        setErrorMsg(null);
      }, 200);
      return () => window.clearTimeout(t);
    }
  }, [open]);

  const trimmedEmail = email.trim();
  const emailError =
    touched && !trimmedEmail
      ? "Email is required"
      : touched && !EMAIL_RE.test(trimmedEmail)
        ? "Enter a valid email address"
        : null;

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setTouched(true);
    if (!trimmedEmail || !EMAIL_RE.test(trimmedEmail)) return;
    setSubmitting(true);
    // Small perceived-latency buffer to match the rest of the auth flow —
    // the lookup itself is instant since it only reads this device's storage.
    window.setTimeout(() => {
      const result = checkAccountOnThisDevice(trimmedEmail);
      setSubmitting(false);
      if (!result.ok) {
        setErrorMsg({ message: result.error, kind: result.kind });
        setStep("error");
        return;
      }
      if (result.found) {
        setFoundName(result.name);
        setStep("found");
      } else {
        setStep("not-found");
      }
    }, 350);
  };

  const handleOpenChange = (next: boolean) => {
    if (!submitting) onOpenChange(next);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="auth-card overflow-hidden border-border/60 p-0 sm:max-w-[420px]">
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-px opacity-60 [mask-image:linear-gradient(to_right,transparent,black_20%,black_80%,transparent)]"
          style={{ background: "var(--gradient-gold)" }}
        />

        <div className="p-6 sm:p-7">
          {step === "form" && (
            <>
              <DialogHeader className="space-y-2">
                <div className="mb-1 grid h-10 w-10 place-items-center rounded-xl bg-primary/15 ring-1 ring-primary/30">
                  <KeyRound className="h-4.5 w-4.5 text-primary" strokeWidth={2.2} />
                </div>
                <DialogTitle className="font-display text-xl font-bold tracking-tight">
                  Forgot your password?
                </DialogTitle>
              </DialogHeader>

              <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
                NonJournal has no server, so there's no email or reset link we can send you —
                your password is stored only in this browser and is never transmitted anywhere.
                Enter your account email and we'll check whether an account exists on{" "}
                <span className="font-medium text-foreground">this device</span>, and tell you
                honestly what your options are.
              </p>

              <form className="mt-6 space-y-4" onSubmit={onSubmit} noValidate>
                <div className="space-y-1.5">
                  <Label
                    htmlFor="recovery-email"
                    className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground/85"
                  >
                    Account email
                  </Label>
                  <div className="auth-field-shell group relative">
                    {submitting ? (
                      <Loader2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />
                    ) : (
                      <Mail
                        className={cn(
                          "pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 transition-transform transition-colors duration-200 group-focus-within:scale-110",
                          emailError ? "text-loss" : "text-muted-foreground",
                        )}
                      />
                    )}
                    <Input
                      id="recovery-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      onBlur={() => setTouched(true)}
                      placeholder="you@example.com"
                      autoComplete="email"
                      autoFocus
                      disabled={submitting}
                      aria-invalid={!!emailError}
                      aria-describedby={emailError ? "recovery-email-error" : undefined}
                      className={cn(
                        "h-11 pl-9",
                        emailError && "border-loss/60 bg-loss/[0.04] focus-visible:ring-loss/40",
                      )}
                    />
                  </div>
                  {emailError && (
                    <p
                      id="recovery-email-error"
                      className="animate-auth-feedback-in flex items-center gap-1.5 text-[12px] text-loss"
                    >
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      {emailError}
                    </p>
                  )}
                </div>

                <Button
                  type="submit"
                  className="group relative h-11 w-full overflow-hidden text-[15px] font-semibold transition-[transform,box-shadow,background-color] duration-150 ease-out hover:shadow-md active:scale-[0.985] active:bg-primary/95"
                  disabled={submitting}
                  aria-busy={submitting}
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 -translate-x-[120%] skew-x-[-12deg] bg-gradient-to-r from-transparent via-white/20 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-[120%]"
                  />
                  <span
                    key={submitting ? "loading" : "idle"}
                    className="animate-auth-crossfade relative inline-flex items-center gap-2"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Checking this device...
                      </>
                    ) : (
                      "Check this device"
                    )}
                  </span>
                </Button>
              </form>

              <button
                type="button"
                onClick={onBackToLogin}
                className="mt-5 flex w-full items-center justify-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to sign in
              </button>
            </>
          )}

          {step === "found" && (
            <div className="animate-auth-field-in">
              <DialogHeader className="space-y-2">
                <div className="mb-1 grid h-10 w-10 place-items-center rounded-xl bg-primary/15 ring-1 ring-primary/30">
                  <MonitorSmartphone className="h-4.5 w-4.5 text-primary" strokeWidth={2.2} />
                </div>
                <DialogTitle className="font-display text-xl font-bold tracking-tight">
                  Account found on this device
                </DialogTitle>
              </DialogHeader>

              <div className="mt-3 space-y-3 text-[13px] leading-relaxed text-muted-foreground">
                <p>
                  There's an account for <span className="font-medium text-foreground">{trimmedEmail}</span>
                  {foundName ? (
                    <>
                      {" "}
                      (<span className="font-medium text-foreground">{foundName}</span>)
                    </>
                  ) : null}{" "}
                  in this browser's storage.
                </p>
                <p>
                  Since passwords aren't sent anywhere, we genuinely can't reset or recover it for
                  you. If it comes back to you, sign in normally. If it's truly lost, your only
                  option is creating a new account — your existing journal data will stay on this
                  device under the old login, it just won't be reachable without that password.
                </p>
              </div>

              <div className="mt-6 flex flex-col gap-2">
                <Button className="h-11 w-full text-[15px] font-semibold" onClick={onBackToLogin}>
                  Back to sign in
                </Button>
                <button
                  type="button"
                  onClick={() => {
                    setStep("form");
                    setEmail("");
                    setTouched(false);
                  }}
                  className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                >
                  Check a different email
                </button>
              </div>
            </div>
          )}

          {step === "not-found" && (
            <div className="animate-auth-field-in">
              <DialogHeader className="space-y-2">
                <div className="mb-1 grid h-10 w-10 place-items-center rounded-xl bg-loss/10 ring-1 ring-loss/30">
                  <AlertCircle className="h-4.5 w-4.5 text-loss" strokeWidth={2.2} />
                </div>
                <DialogTitle className="font-display text-xl font-bold tracking-tight">
                  No account on this device
                </DialogTitle>
              </DialogHeader>

              <div className="mt-3 space-y-3 text-[13px] leading-relaxed text-muted-foreground">
                <p>
                  We didn't find an account for{" "}
                  <span className="font-medium text-foreground">{trimmedEmail}</span> in this
                  browser's storage.
                </p>
                <p>
                  NonJournal accounts don't sync across devices or browsers — if you signed up
                  somewhere else (a different browser, computer, or in private/incognito mode
                  that's since been cleared), that account won't show up here, and there's no way
                  to recover it from this device either.
                </p>
              </div>

              <div className="mt-6 flex flex-col gap-2">
                <Button
                  className="h-11 w-full text-[15px] font-semibold"
                  onClick={() => {
                    setStep("form");
                    setEmail("");
                    setTouched(false);
                  }}
                >
                  Try another email
                </Button>
                <button
                  type="button"
                  onClick={onBackToLogin}
                  className="flex w-full items-center justify-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back to sign in
                </button>
              </div>
            </div>
          )}

          {step === "error" && errorMsg && (
            <div className="animate-auth-field-in">
              <DialogHeader className="space-y-2">
                <div className="mb-1 grid h-10 w-10 place-items-center rounded-xl bg-loss/10 ring-1 ring-loss/30">
                  {(() => {
                    const Icon = ERROR_ICON[errorMsg.kind];
                    return <Icon className="h-4.5 w-4.5 text-loss" strokeWidth={2.2} />;
                  })()}
                </div>
                <DialogTitle className="font-display text-xl font-bold tracking-tight">
                  Couldn't check this device
                </DialogTitle>
              </DialogHeader>

              <p className="mt-3 text-[13px] leading-relaxed text-muted-foreground">
                {errorMsg.message}
              </p>

              <div className="mt-6 flex flex-col gap-2">
                <Button
                  className="h-11 w-full text-[15px] font-semibold"
                  onClick={() => setStep("form")}
                >
                  Try again
                </Button>
                <button
                  type="button"
                  onClick={onBackToLogin}
                  className="flex w-full items-center justify-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back to sign in
                </button>
              </div>
            </div>
          )}

          {step === "form" && (
            <div className="mt-6 flex items-center justify-center gap-1.5 border-t border-border/60 pt-5 text-[11px] text-muted-foreground">
              <ShieldCheck className="h-3.5 w-3.5 text-primary/80" strokeWidth={2.2} />
              Nothing you enter here ever leaves this device.
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
