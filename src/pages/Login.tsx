import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ChevronLeft,
  Circle,
  Eye,
  EyeOff,
  Fingerprint,
  Lock,
  Loader2,
  LineChart,
  Mail,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  User,
  WifiOff,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/AppShell";
import { useAuth, passwordStrength, EMAIL_RE, suggestEmailFix, type AuthErrorKind } from "@/lib/auth";
import { ForgotPasswordDialog } from "@/components/ForgotPasswordDialog";

type Mode = "login" | "signup";
type Step = "welcome" | "form";

const ERROR_KIND_ICON: Record<AuthErrorKind, typeof AlertCircle> = {
  validation: AlertCircle,
  credentials: AlertCircle,
  conflict: AlertCircle,
  storage: WifiOff,
  session: ShieldAlert,
  server: AlertTriangle,
};

const FEATURES = [
  {
    icon: BarChart3,
    title: "Institutional-grade analytics",
    body: "Break down every trade by setup, session, and instrument.",
  },
  {
    icon: ShieldCheck,
    title: "Private by design",
    body: "Your journal lives on this device only — nothing is uploaded.",
  },
  {
    icon: Sparkles,
    title: "Built for discipline",
    body: "Journal the process, not just the P&L, and spot your edge.",
  },
] as const;

function AuthBrand({ compact = false, on = "dark" }: { compact?: boolean; on?: "dark" | "light" }) {
  const isDark = on === "dark";
  return (
    <div className="flex items-center gap-2.5">
      <div
        className={cn(
          "grid shrink-0 place-items-center rounded-xl bg-primary/15 ring-1 ring-primary/30",
          compact ? "h-8 w-8" : "h-9 w-9",
        )}
      >
        <LineChart
          aria-hidden="true"
          className={compact ? "h-4 w-4 text-primary" : "h-4.5 w-4.5 text-primary"}
          strokeWidth={2.5}
        />
      </div>
      <div className="leading-none">
        <p
          className={cn(
            "font-display font-bold tracking-tight",
            compact ? "text-sm" : "text-[15px]",
            isDark ? "text-white" : "text-foreground",
          )}
        >
          Non<span className="text-primary">Journal</span>
        </p>
        {!compact && (
          <p
            className={cn(
              "mt-1 text-[10px] uppercase tracking-[0.18em]",
              isDark ? "text-white/45" : "text-muted-foreground",
            )}
          >
            Pro Terminal
          </p>
        )}
      </div>
    </div>
  );
}

function EquityVisual({ compact = false }: { compact?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "relative overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] p-4",
        compact ? "px-4 py-3.5" : "p-5",
      )}
    >
      <div className="mb-2.5 flex items-center justify-between">
        <span className="text-[11px] font-medium uppercase tracking-[0.1em] text-white/40">
          Equity curve
        </span>
        <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-medium text-primary">
          For illustration
        </span>
      </div>
      <svg
        viewBox="0 0 400 130"
        preserveAspectRatio="none"
        className={compact ? "h-14 w-full" : "h-20 w-full"}
        fill="none"
      >
        <defs>
          <linearGradient id="equityFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-primary)" stopOpacity="0.4" />
            <stop offset="100%" stopColor="var(--color-primary)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <g stroke="oklch(1 0 0 / 0.07)" strokeWidth="1">
          <line x1="0" y1="30" x2="400" y2="30" />
          <line x1="0" y1="65" x2="400" y2="65" />
          <line x1="0" y1="100" x2="400" y2="100" />
        </g>
        <path
          d="M0,112 L36,96 L72,104 L108,76 L144,86 L180,52 L216,62 L252,32 L288,40 L324,14 L360,22 L400,8 L400,130 L0,130 Z"
          fill="url(#equityFill)"
        />
        <path
          d="M0,112 L36,96 L72,104 L108,76 L144,86 L180,52 L216,62 L252,32 L288,40 L324,14 L360,22 L400,8"
          stroke="var(--color-primary)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="400" cy="8" r="9" fill="var(--color-primary)" opacity="0.18" />
        <circle cx="400" cy="8" r="3.5" fill="var(--color-primary)" />
      </svg>
    </div>
  );
}

function AuthBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* Graphite wash */}
      <div
        className="absolute inset-0 opacity-70"
        style={{ background: "var(--gradient-graphite)" }}
      />
      {/* Radial lighting */}
      <div className="animate-auth-drift absolute -right-40 -top-44 h-[32rem] w-[32rem] rounded-full bg-primary/[0.07] blur-[130px]" />
      <div className="absolute -left-36 bottom-[-11rem] h-[28rem] w-[28rem] rounded-full bg-primary/[0.045] blur-[140px]" />
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 55% 45% at 50% 38%, oklch(1 0 0 / 0.035), transparent 70%)",
        }}
      />
      {/* Soft shadow toward the edges */}
      <div
        className="absolute inset-0"
        style={{
          boxShadow: "inset 0 0 140px 40px oklch(0 0 0 / 0.14)",
        }}
      />
      {/* Very subtle geometric grid */}
      <div
        className="absolute inset-0 opacity-[0.035]"
        style={{
          backgroundImage:
            "linear-gradient(var(--color-foreground) 1px, transparent 1px), linear-gradient(90deg, var(--color-foreground) 1px, transparent 1px)",
          backgroundSize: "58px 58px",
        }}
      />
      {/* Abstract financial grid, market line and faint data points */}
      <svg
        className="absolute inset-0 h-full w-full opacity-[0.06]"
        viewBox="0 0 800 1000"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        <g stroke="var(--color-foreground)" strokeWidth="1">
          <line x1="0" y1="180" x2="800" y2="180" />
          <line x1="0" y1="400" x2="800" y2="400" />
          <line x1="0" y1="620" x2="800" y2="620" />
          <line x1="0" y1="840" x2="800" y2="840" />
          <line x1="140" y1="0" x2="140" y2="1000" />
          <line x1="420" y1="0" x2="420" y2="1000" />
          <line x1="700" y1="0" x2="700" y2="1000" />
        </g>
        <path
          d="M-60,780 L50,715 L160,745 L270,615 L380,665 L490,510 L600,555 L710,405 L820,455 L930,300"
          stroke="var(--color-primary)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <g fill="var(--color-primary)">
          <circle cx="160" cy="745" r="3.5" />
          <circle cx="380" cy="665" r="3.5" />
          <circle cx="600" cy="555" r="3.5" />
          <circle cx="820" cy="455" r="3.5" />
        </g>
      </svg>
      {/* Fade the pattern near the card so it stays a backdrop, not a focal point */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 42% 46% at 50% 55%, var(--color-background) 0%, transparent 72%)",
          opacity: 0.55,
        }}
      />
    </div>
  );
}

function AuthAside() {
  return (
    <div className="relative hidden overflow-hidden bg-[oklch(0.13_0.014_260)] lg:flex lg:w-[46%] lg:flex-col lg:justify-between xl:w-[42%]">
      {/* Ambient lighting */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="animate-auth-drift absolute -left-24 -top-32 h-[26rem] w-[26rem] rounded-full bg-primary/15 blur-[110px]" />
        <div className="absolute bottom-[-8rem] right-[-6rem] h-[24rem] w-[24rem] rounded-full bg-primary/10 blur-[120px]" />
        <div
          className="absolute inset-0 opacity-[0.05]"
          style={{
            backgroundImage:
              "linear-gradient(oklch(0.9 0 0) 1px, transparent 1px), linear-gradient(90deg, oklch(0.9 0 0) 1px, transparent 1px)",
            backgroundSize: "44px 44px",
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-[oklch(0.13_0.014_260)]" />
      </div>

      <div className="relative z-10 flex flex-1 flex-col justify-between p-10 xl:p-14">
        <AuthBrand />

        <div className="max-w-md">
          <p className="font-display text-[2rem] font-bold leading-[1.15] tracking-tight text-white xl:text-[2.35rem]">
            Trade with data,
            <br />
            not memory.
          </p>
          <p className="mt-4 text-[15px] leading-relaxed text-white/55">
            A precision journal for traders who treat their edge like an
            asset — track setups, review mistakes, and compound what works.
          </p>

          <div className="mt-7">
            <EquityVisual />
          </div>

          <div className="mt-8 space-y-5">
            {FEATURES.map((f) => (
              <div key={f.title} className="flex items-start gap-3.5">
                <div className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.04]">
                  <f.icon aria-hidden="true" className="h-4 w-4 text-primary" strokeWidth={2.2} />
                </div>
                <div>
                  <p className="text-sm font-semibold text-white/90">{f.title}</p>
                  <p className="mt-0.5 text-[13px] leading-relaxed text-white/45">{f.body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <p className="text-[11px] text-white/30">
          © {new Date().getFullYear()} NonJournal. All data stays on your device.
        </p>
      </div>
    </div>
  );
}

function PremiumCta({
  icon: Icon,
  label,
  onClick,
}: {
  icon: typeof ArrowRight;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "group relative flex h-[52px] w-full items-center justify-center gap-2 overflow-hidden rounded-2xl px-6 text-[15px] font-semibold text-[oklch(0.16_0.014_260)]",
        "shadow-[0_14px_34px_-12px_oklch(0.7_0.16_75/0.55)] transition-transform duration-150 ease-out active:scale-[0.98]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[oklch(0.13_0.014_260)]",
      )}
      style={{ background: "var(--gradient-gold)" }}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -translate-x-[120%] skew-x-[-12deg] bg-gradient-to-r from-transparent via-white/35 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-[120%] group-active:translate-x-[120%]"
      />
      <Icon aria-hidden="true" className="relative h-4 w-4" strokeWidth={2.4} />
      <span className="relative">{label}</span>
    </button>
  );
}

function MobileWelcome({
  onGetStarted,
}: {
  onGetStarted: () => void;
}) {
  return (
    <div
      className="relative flex min-h-dvh flex-col overflow-hidden bg-[oklch(0.13_0.014_260)] px-5 pb-7 lg:hidden"
      style={{ paddingTop: "max(1.25rem, env(safe-area-inset-top))" }}
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="animate-auth-drift absolute -left-20 -top-28 h-72 w-72 rounded-full bg-primary/20 blur-[90px]" />
        <div className="absolute -right-16 top-1/3 h-64 w-64 rounded-full bg-primary/10 blur-[100px]" />
        <div className="absolute -bottom-24 left-1/4 h-64 w-64 rounded-full bg-[oklch(0.7_0.15_75/0.16)] blur-[100px]" />
        <div
          className="absolute inset-0 opacity-[0.05]"
          style={{
            backgroundImage:
              "linear-gradient(oklch(0.9 0 0) 1px, transparent 1px), linear-gradient(90deg, oklch(0.9 0 0) 1px, transparent 1px)",
            backgroundSize: "44px 44px",
          }}
        />
      </div>

      <div className="relative z-10 flex items-center justify-between">
        <AuthBrand />
        <ThemeToggle />
      </div>

      <div className="relative z-10 flex flex-1 flex-col justify-center py-8">
        <div className="animate-auth-rise" style={{ animationDelay: "40ms" }}>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-primary">
            <Sparkles aria-hidden="true" className="h-3 w-3" />
            Pro Terminal
          </span>
          <h1 className="mt-4 font-display text-[2rem] font-bold leading-[1.15] tracking-tight text-white">
            Trade with data,
            <br />
            not memory.
          </h1>
          <p className="mt-3 max-w-[30ch] text-[15px] leading-relaxed text-white/55">
            A precision journal for traders who treat their edge like an
            asset — track setups, review mistakes, and compound what works.
          </p>
        </div>

        <div className="animate-auth-rise mt-7" style={{ animationDelay: "110ms" }}>
          <EquityVisual compact />
        </div>

        <div
          className="animate-auth-rise mt-6 hidden space-y-2.5 [@media(min-height:700px)]:block"
          style={{ animationDelay: "170ms" }}
        >
          {FEATURES.map((f, i) => (
            <div
              key={f.title}
              className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5"
            >
              <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/[0.04]">
                <f.icon aria-hidden="true" className="h-3.5 w-3.5 text-primary" strokeWidth={2.2} />
              </div>
              <div className="min-w-0">
                <p className="text-[12.5px] font-semibold leading-tight text-white/90">{f.title}</p>
                <p className="mt-0.5 truncate text-[11px] leading-tight text-white/45">{f.body}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="animate-auth-rise relative z-10 space-y-3" style={{ animationDelay: "220ms" }}>
        <PremiumCta icon={Fingerprint} label="Get started" onClick={onGetStarted} />
        <p className="flex items-center justify-center gap-1.5 pt-1 text-[11px] text-white/35">
          <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5 text-primary/80" strokeWidth={2.2} />
          Private by design — nothing leaves this device.
        </p>
      </div>
    </div>
  );
}

function MobileHero({ mode, onBack }: { mode: Mode; onBack: () => void }) {
  return (
    <div
      className="relative overflow-hidden rounded-b-[2rem] bg-[oklch(0.13_0.014_260)] px-5 pb-6 shadow-[0_20px_50px_-25px_oklch(0_0_0/0.7)] [@media(max-height:700px)]:pb-4 lg:hidden"
      style={{ paddingTop: "max(1.5rem, env(safe-area-inset-top))" }}
    >
      {/* Echoes the gold hairline on the form card below, so the two pieces
          read as one composition instead of a hero bolted onto a form. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px opacity-40 [mask-image:linear-gradient(to_right,transparent,black_20%,black_80%,transparent)]"
        style={{ background: "var(--gradient-gold)" }}
      />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="animate-auth-drift absolute -left-16 -top-24 h-64 w-64 rounded-full bg-primary/20 blur-[80px]" />
        <div className="absolute -right-14 bottom-[-4rem] h-56 w-56 rounded-full bg-primary/10 blur-[90px]" />
      </div>

      <div className="relative z-10">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back"
              className="-ml-1.5 grid h-8 w-8 shrink-0 place-items-center rounded-full text-white/60 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/40"
            >
              <ChevronLeft aria-hidden="true" className="h-4.5 w-4.5" />
            </button>
            <AuthBrand compact />
          </div>
          <ThemeToggle />
        </div>

        <h1 className="mt-5 font-display text-[1.5rem] font-bold leading-[1.2] tracking-tight text-white [@media(max-height:700px)]:mt-3 [@media(max-height:700px)]:text-[1.3rem]">
          {mode === "login" ? "Welcome back." : "Trade with data, not memory."}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-white/55 [@media(max-height:700px)]:hidden">
          {mode === "login"
            ? "Log in to pick up your trading journal — private, local, precise."
            : "A precision journal that stays on your device, built for serious traders."}
        </p>

        {/* On short viewports (small-screen-height phones, or a phone with the
            keyboard eating half the screen) this stack is the first thing to
            go, top to bottom — the login form staying on-screen matters more
            than the illustration and feature list below it. */}
        <div className="mt-4 hidden [@media(min-height:560px)]:block">
          <EquityVisual compact />
        </div>

        <div className="mt-4 hidden space-y-2.5 [@media(min-height:740px)]:block">
          {FEATURES.map((f, i) => (
            <div
              key={f.title}
              className="animate-auth-feedback-in flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5"
              style={{ animationDelay: `${i * 70}ms` }}
            >
              <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/[0.04]">
                <f.icon aria-hidden="true" className="h-3.5 w-3.5 text-primary" strokeWidth={2.2} />
              </div>
              <div className="min-w-0">
                <p className="text-[12.5px] font-semibold leading-tight text-white/90">{f.title}</p>
                <p className="mt-0.5 truncate text-[11px] leading-tight text-white/45">{f.body}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}


function PasswordInsights({ password, touched }: { password: string; touched: boolean }) {
  const meetsMinLength = password.length >= 6;
  const flagUnmet = touched && password.length > 0 && !meetsMinLength;
  const { score, label } = useMemo(() => passwordStrength(password), [password]);
  const barColor =
    score <= 1 ? "bg-loss" : score === 2 ? "bg-gold" : score === 3 ? "bg-primary" : "bg-profit";

  return (
    <div className="space-y-2.5 pt-1">
      {/* Requirement status — this is the one rule the backend actually
          enforces (password.length >= 6 in auth.tsx). Nothing else here is
          a hard requirement, so nothing else gets a pass/fail indicator. */}
      <div className="flex items-center gap-2 text-[12px]">
        {meetsMinLength ? (
          <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-profit" />
        ) : flagUnmet ? (
          <XCircle aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-loss" />
        ) : (
          <Circle aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        )}
        <span
          className={cn(
            meetsMinLength
              ? "text-foreground"
              : flagUnmet
                ? "text-loss"
                : "text-muted-foreground",
          )}
        >
          At least 6 characters
        </span>
        <span className="ml-auto text-[10px] font-medium uppercase tracking-[0.06em] text-muted-foreground">
          Required
        </span>
      </div>

      {password && (
        <div>
          <div className="flex items-center gap-2.5">
            <div className="flex h-1 flex-1 gap-1">
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className={cn(
                    "h-full flex-1 rounded-full bg-border/70 transition-colors duration-300",
                    i < score && barColor,
                  )}
                />
              ))}
            </div>
            <span className="w-[72px] shrink-0 text-right text-[11px] font-medium text-muted-foreground">
              {label}
            </span>
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
            Strength guide only — length is the only thing required to create an account.
          </p>
        </div>
      )}
    </div>
  );
}

export function LoginPage() {
  const { user, hydrated, sessionNotice, clearSessionNotice, login, signup } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("login");
  const [step, setStep] = useState<Step>("welcome");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState<{ message: string; kind: AuthErrorKind } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState<Mode | null>(null);
  const [nameTouched, setNameTouched] = useState(false);
  const [emailTouched, setEmailTouched] = useState(false);
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [confirmPasswordTouched, setConfirmPasswordTouched] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  // Imperatively restart the shake animation on each failed attempt — toggling
  // a class name alone won't replay a CSS animation that's already applied,
  // so we remove it, force a reflow, then re-add it.
  const shakeCard = () => {
    const el = cardRef.current;
    if (!el) return;
    el.classList.remove("animate-auth-shake");
    void el.offsetWidth;
    el.classList.add("animate-auth-shake");
  };

  // A stale/invalid session (e.g. the account behind it was removed) is
  // surfaced once, here, on arrival — this reflects something that already
  // happened, not a premature validation error on an untouched form.
  useEffect(() => {
    if (sessionNotice) {
      setError({ message: sessionNotice, kind: "session" });
      clearSessionNotice();
    }
  }, [sessionNotice, clearSessionNotice]);

  // While `success` is set we're mid celebration-transition after a fresh
  // login/signup — hold off on the declarative redirect so the success state
  // in the card gets a moment on screen; the imperative navigate() below
  // takes over once the brief animation has played.
  if (hydrated && user && !success) {
    const from = (location.state as { from?: string } | null)?.from ?? "/";
    return <Navigate to={from} replace />;
  }

  const trimmedName = name.trim();
  const nameError =
    mode === "signup" && nameTouched && !trimmedName ? "Display name is required" : null;

  const trimmedEmail = email.trim();
  const emailFix = trimmedEmail ? suggestEmailFix(trimmedEmail) : null;
  const emailError =
    emailTouched && !trimmedEmail
      ? "Email is required"
      : emailTouched && !EMAIL_RE.test(trimmedEmail)
        ? "Enter a valid email address"
        : emailTouched && emailFix
          ? `Did you mean ${emailFix}?`
          : null;

  const passwordError =
    passwordTouched && !password
      ? "Password is required"
      : mode === "signup" && passwordTouched && password.length > 0 && password.length < 6
        ? "Password must be at least 6 characters"
        : null;

  // Confirm-password is purely a client-side check — it's never sent to the
  // backend, it just catches typos before an account gets created with a
  // password the user didn't mean to set.
  const confirmPasswordError =
    mode === "signup" && confirmPasswordTouched && !confirmPassword
      ? "Confirm your password"
      : mode === "signup" && confirmPasswordTouched && confirmPassword !== password
        ? "Passwords don't match"
        : null;

  const switchMode = (next: Mode) => {
    setMode(next);
    setError(null);
    setNameTouched(false);
    setEmailTouched(false);
    setPasswordTouched(false);
    setConfirmPasswordTouched(false);
    setConfirmPassword("");
  };

  // The mobile welcome screen only picks which tab the form opens on —
  // the underlying login/signup logic is unchanged, this just decides
  // when the form becomes visible on small screens.
  const beginAuth = (next: Mode) => {
    switchMode(next);
    setStep("form");
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    // Belt-and-suspenders guard: the button is disabled while submitting,
    // but this also blocks a stray double-fire (e.g. Enter + click landing
    // in the same tick, before React has re-rendered the disabled state).
    if (submitting) return;
    setError(null);
    setNameTouched(true);
    setEmailTouched(true);
    setPasswordTouched(true);
    setConfirmPasswordTouched(true);
    const nameValid = mode === "login" || !!trimmedName;
    const emailValid = trimmedEmail && EMAIL_RE.test(trimmedEmail) && !suggestEmailFix(trimmedEmail);
    const passwordValid = password && (mode === "login" || password.length >= 6);
    const confirmValid = mode === "login" || confirmPassword === password;
    if (!nameValid || !emailValid || !passwordValid || !confirmValid) {
      shakeCard();
      return;
    }
    setSubmitting(true);
    // Small perceived-latency buffer keeps the transition from feeling abrupt
    // even though auth resolves locally and instantly.
    window.setTimeout(() => {
      const result =
        mode === "login"
          ? login(email, password, remember)
          : signup(name, email, password, remember);
      setSubmitting(false);
      if (!result.ok) {
        setError({ message: result.error, kind: result.kind });
        shakeCard();
        return;
      }
      setSuccess(mode);
      const from = (location.state as { from?: string } | null)?.from ?? "/";
      // Hold on the success state briefly so it reads as a confirmation
      // rather than an instant cut to the dashboard.
      window.setTimeout(() => navigate(from, { replace: true }), 620);
    }, 220);
  };

  return (
    <main className="flex min-h-dvh flex-col overflow-x-hidden bg-background lg:flex-row">
      <AuthAside />

      {step === "welcome" && (
        <MobileWelcome onGetStarted={() => beginAuth("signup")} />
      )}

      {/* On mobile this whole group (hero + form card) only exists once a
          path has been chosen from the welcome screen above; on large
          screens the welcome screen never renders (it's lg:hidden) so this
          stays visible unconditionally, matching the original desktop
          layout. `contents` keeps these as direct flex children of `main`. */}
      <div className={step === "form" ? "contents" : "hidden lg:contents"}>
        <MobileHero mode={mode} onBack={() => setStep("welcome")} />

        <div className="relative flex flex-1 flex-col overflow-hidden bg-background">
          <AuthBackdrop />

        <div className="absolute right-4 top-4 z-10 hidden sm:right-6 sm:top-6 lg:block">
          <ThemeToggle />
        </div>

        <div className="-mt-6 grid flex-1 place-items-start px-4 pb-10 pt-0 sm:px-6 sm:pb-16 lg:mt-0 lg:place-items-center lg:py-16">
          <div
            key={mode}
            className="animate-auth-panel-in relative z-10 w-full max-w-[380px] lg:mx-auto"
          >
            <div className="mb-7 hidden text-left lg:block">
              <div className="mb-6">
                <AuthBrand compact on="light" />
              </div>
              <h1 className="font-display text-2xl font-bold tracking-tight">
                {mode === "login" ? "Welcome back" : "Create your account"}
              </h1>
              <p className="mt-1.5 text-sm text-muted-foreground">
                {mode === "login"
                  ? "Log in to pick up your trading journal."
                  : "Set up your terminal in under a minute."}
              </p>
            </div>

            <div
              ref={cardRef}
              className="auth-card animate-auth-card-in relative overflow-hidden border border-border/60 p-7 sm:p-8"
            >
              <div
                className="pointer-events-none absolute inset-x-0 top-0 h-px opacity-60 [mask-image:linear-gradient(to_right,transparent,black_20%,black_80%,transparent)]"
                style={{ background: "var(--gradient-gold)" }}
              />

              {success ? (
                <div
                  role="status"
                  aria-live="polite"
                  className="flex flex-col items-center justify-center gap-4 py-12 text-center"
                >
                  <div className="animate-auth-success-pop grid h-14 w-14 place-items-center rounded-full bg-profit/15 ring-1 ring-profit/30">
                    <CheckCircle2 aria-hidden="true" className="h-7 w-7 text-profit" strokeWidth={2.4} />
                  </div>
                  <div className="animate-auth-feedback-in">
                    <p className="font-display text-lg font-bold tracking-tight">
                      {success === "login" ? "Welcome back" : "Account created"}
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Taking you to your terminal…
                    </p>
                  </div>
                </div>
              ) : (
              <>
              <div className="mb-7 flex rounded-xl border border-border/70 bg-surface-2/50 p-1 text-sm font-medium">
                <button
                  type="button"
                  onClick={() => switchMode("login")}
                  aria-pressed={mode === "login"}
                  className={cn(
                    "min-h-[44px] flex-1 rounded-lg py-2 transition-all duration-200",
                    "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-card",
                    mode === "login"
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={() => switchMode("signup")}
                  aria-pressed={mode === "signup"}
                  className={cn(
                    "min-h-[44px] flex-1 rounded-lg py-2 transition-all duration-200",
                    "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-card",
                    mode === "signup"
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  Sign up
                </button>
              </div>

              <form className="space-y-5" onSubmit={onSubmit} noValidate>
                {mode === "signup" && (
                  <div className="space-y-1.5">
                    <Label htmlFor="name" className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                      Display name
                    </Label>
                    <div className="auth-field-shell group relative">
                      <User
                        aria-hidden="true"
                        className={cn(
                          "pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 transition-transform transition-colors duration-200 group-focus-within:scale-110",
                          nameError ? "text-loss" : "text-muted-foreground",
                        )}
                      />
                      <Input
                        id="name"
                        value={name}
                        onChange={(e) => {
                          setName(e.target.value);
                          if (error) setError(null);
                        }}
                        onBlur={() => setNameTouched(true)}
                        placeholder="How you'll appear in the app"
                        autoComplete="name"
                        disabled={submitting}
                        aria-invalid={!!nameError}
                        aria-describedby={nameError ? "name-error" : undefined}
                        className={cn(
                          "h-11 pl-9",
                          nameError && "border-loss/60 bg-loss/[0.04] focus-visible:ring-loss/40",
                        )}
                      />
                    </div>
                    {nameError && (
                      <p id="name-error" role="alert" className="animate-auth-feedback-in flex items-center gap-1.5 text-[12px] text-loss">
                        <AlertCircle aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                        {nameError}
                      </p>
                    )}
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="email" className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                    Email
                  </Label>
                  <div className="auth-field-shell group relative">
                    {submitting ? (
                      <Loader2 aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />
                    ) : (
                      <Mail
                        aria-hidden="true"
                        className={cn(
                          "pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 transition-transform transition-colors duration-200 group-focus-within:scale-110",
                          emailError ? "text-loss" : "text-muted-foreground",
                        )}
                      />
                    )}
                    <Input
                      id="email"
                      type="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (error) setError(null);
                      }}
                      onBlur={() => setEmailTouched(true)}
                      placeholder="you@example.com"
                      autoComplete="email"
                      disabled={submitting}
                      aria-invalid={!!emailError}
                      aria-describedby={emailError ? "email-error" : undefined}
                      className={cn(
                        "h-11 pl-9",
                        emailError &&
                          "border-loss/60 bg-loss/[0.04] focus-visible:ring-loss/40",
                      )}
                    />
                  </div>
                  {emailError && (
                    <p
                      id="email-error"
                      role="alert"
                      className="animate-auth-feedback-in flex items-center gap-1.5 text-[12px] text-loss"
                    >
                      <AlertCircle aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                      {emailError}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="password" className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                      Password
                    </Label>
                    {mode === "login" && (
                      <button
                        type="button"
                        onClick={() => setForgotOpen(true)}
                        className="-my-2 rounded py-2 text-[11px] font-medium text-muted-foreground underline decoration-dotted underline-offset-2 transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="auth-field-shell group relative">
                    <Lock
                      aria-hidden="true"
                      className={cn(
                        "pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 transition-transform transition-colors duration-200 group-focus-within:scale-110",
                        passwordError ? "text-loss" : "text-muted-foreground",
                      )}
                    />
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (error) setError(null);
                      }}
                      onBlur={() => setPasswordTouched(true)}
                      placeholder="••••••••"
                      autoComplete={mode === "login" ? "current-password" : "new-password"}
                      disabled={submitting}
                      aria-invalid={!!passwordError}
                      aria-describedby={passwordError ? "password-error" : undefined}
                      className={cn(
                        "h-11 pl-9 pr-11",
                        passwordError &&
                          "border-loss/60 bg-loss/[0.04] focus-visible:ring-loss/40",
                      )}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      aria-pressed={showPassword}
                      disabled={submitting}
                      className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-md text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <span key={showPassword ? "eye" : "eyeoff"} className="animate-auth-icon-pop inline-flex">
                        {showPassword ? <Eye aria-hidden="true" className="h-4 w-4" /> : <EyeOff aria-hidden="true" className="h-4 w-4" />}
                      </span>
                    </button>
                  </div>
                  {passwordError && (
                    <p
                      id="password-error"
                      role="alert"
                      className="animate-auth-feedback-in flex items-center gap-1.5 text-[12px] text-loss"
                    >
                      <AlertCircle aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                      {passwordError}
                    </p>
                  )}
                  {mode === "signup" && (
                    <PasswordInsights password={password} touched={passwordTouched} />
                  )}
                </div>

                {mode === "signup" && (
                  <div className="space-y-1.5">
                    <Label
                      htmlFor="confirm-password"
                      className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground"
                    >
                      Confirm password
                    </Label>
                    <div className="auth-field-shell group relative">
                      <Lock
                        aria-hidden="true"
                        className={cn(
                          "pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 transition-transform transition-colors duration-200 group-focus-within:scale-110",
                          confirmPasswordError ? "text-loss" : "text-muted-foreground",
                        )}
                      />
                      <Input
                        id="confirm-password"
                        type={showConfirmPassword ? "text" : "password"}
                        value={confirmPassword}
                        onChange={(e) => {
                          setConfirmPassword(e.target.value);
                          if (error) setError(null);
                        }}
                        onBlur={() => setConfirmPasswordTouched(true)}
                        placeholder="••••••••"
                        autoComplete="new-password"
                        disabled={submitting}
                        aria-invalid={!!confirmPasswordError}
                        aria-describedby={confirmPasswordError ? "confirm-password-error" : undefined}
                        className={cn(
                          "h-11 pl-9 pr-11",
                          confirmPasswordError &&
                            "border-loss/60 bg-loss/[0.04] focus-visible:ring-loss/40",
                        )}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((v) => !v)}
                        aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                        aria-pressed={showConfirmPassword}
                        disabled={submitting}
                        className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-md text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <span
                          key={showConfirmPassword ? "eye" : "eyeoff"}
                          className="animate-auth-icon-pop inline-flex"
                        >
                          {showConfirmPassword ? <Eye aria-hidden="true" className="h-4 w-4" /> : <EyeOff aria-hidden="true" className="h-4 w-4" />}
                        </span>
                      </button>
                    </div>
                    {confirmPasswordError && (
                      <p
                        id="confirm-password-error"
                        role="alert"
                        className="animate-auth-feedback-in flex items-center gap-1.5 text-[12px] text-loss"
                      >
                        <AlertCircle aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                        {confirmPasswordError}
                      </p>
                    )}
                    {!confirmPasswordError && confirmPassword && confirmPassword === password && (
                      <p className="animate-auth-feedback-in flex items-center gap-1.5 text-[12px] text-profit">
                        <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                        Passwords match
                      </p>
                    )}
                  </div>
                )}

                <label
                  htmlFor="remember-device"
                  className="flex cursor-pointer items-center gap-2 pt-0.5 text-sm text-muted-foreground select-none"
                >
                  <Checkbox
                    id="remember-device"
                    checked={remember}
                    onCheckedChange={(v) => setRemember(v === true)}
                  />
                  Keep me signed in on this device
                </label>

                {error && (
                  <p
                    role="alert"
                    className="animate-auth-feedback-in flex items-start gap-2 rounded-lg border border-loss/40 bg-loss/10 px-3 py-2.5 text-sm text-foreground"
                  >
                    {(() => {
                      const Icon = ERROR_KIND_ICON[error.kind];
                      return <Icon aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-loss" />;
                    })()}
                    {error.message}
                  </p>
                )}

                <Button
                  type="submit"
                  className={cn(
                    "group relative h-11 w-full overflow-hidden text-[15px] font-semibold",
                    "transition-[transform,box-shadow,background-color] duration-150 ease-out",
                    "hover:shadow-md active:scale-[0.985] active:bg-primary/95",
                    "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card",
                  )}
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
                        <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                        {mode === "login" ? "Signing in..." : "Creating account..."}
                      </>
                    ) : (
                      <>
                        {mode === "login" ? "Sign In" : "Create Account"}
                        <ArrowRight aria-hidden="true" className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                      </>
                    )}
                  </span>
                </Button>
              </form>

              <div className="mt-6 flex items-center justify-center gap-1.5 border-t border-border/60 pt-5 text-[11px] text-muted-foreground">
                <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5 text-primary/80" strokeWidth={2.2} />
                Your data stays on this device — nothing is sent to a server.
              </div>
              </>
              )}
            </div>

            {/* Sign Up stays free of any "already have an account" prompt —
                the tab toggle above the form is the only way to switch to
                Sign In. Login keeps its cross-link into Sign Up. */}
            {mode === "login" && (
              <p className="mt-6 text-center text-sm text-muted-foreground">
                New to NonJournal?{" "}
                <button
                  type="button"
                  onClick={() => switchMode("signup")}
                  className="rounded font-medium text-foreground underline-offset-4 hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  Create an account
                </button>
              </p>
            )}
          </div>
        </div>
      </div>
      </div>

      <ForgotPasswordDialog
        open={forgotOpen}
        onOpenChange={setForgotOpen}
        onBackToLogin={() => setForgotOpen(false)}
      />
    </main>
  );
}
