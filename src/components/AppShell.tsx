import { Link, useLocation } from "react-router-dom";
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import {
  BarChart3, BookOpen, CalendarDays, Calculator, Check, ChevronsUpDown, LayoutDashboard, LineChart,
  LogOut, Moon, PanelLeftClose, PanelLeftOpen, Settings, Sun, Table2, X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/auth";
import { useTheme } from "@/lib/theme";
import { money } from "@/lib/analytics";
import { useActiveAccount } from "@/lib/accounts";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { AccentNavTrigger } from "@/components/AccentPicker";

const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/trades", label: "Trades", icon: Table2 },
  { to: "/risk-calculator", label: "Risk calc", icon: Calculator },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/calendar", label: "Calendar", icon: CalendarDays },
  { to: "/journal", label: "Journal", icon: BookOpen },
  { to: "/settings", label: "Settings", icon: Settings },
] as const;

const SIDEBAR_COLLAPSE_KEY = "njp_sidebar_collapsed_v1";
const SIDEBAR_WIDTH_EXPANDED = 248;
const SIDEBAR_WIDTH_COLLAPSED = 76;

function getInitialCollapsed(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_COLLAPSE_KEY) === "1";
  } catch {
    return false;
  }
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className={cn("group flex items-center gap-2.5", compact && "justify-center")}>
      <div className="relative grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary/15 ring-1 ring-primary/30 transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:rotate-[-4deg] group-hover:scale-105">
        <LineChart className="h-4.5 w-4.5 text-primary" strokeWidth={2.5} />
      </div>
      {!compact && (
        <div className="leading-none">
          <p className="font-display text-[15px] font-bold tracking-tight">
            Non<span className="text-primary">Journal</span>
          </p>
          <p className="mt-1 text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            Pro Terminal
          </p>
        </div>
      )}
    </div>
  );
}

function NavRow({
  active,
  collapsed,
  label,
  children,
  ...rest
}: {
  active: boolean;
  collapsed: boolean;
  label: string;
  children: ReactNode;
} & (
  | { as: "link"; to: string; onNavigate?: () => void }
  | { as: "button"; onClick: () => void }
)) {
  const rowClass = cn(
    "group relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]",
    collapsed && "justify-center px-0",
    active
      ? "bg-primary/12 text-foreground"
      : "text-muted-foreground hover:bg-accent/60 hover:text-foreground hover:translate-x-0.5",
  );

  const content =
    rest.as === "link" ? (
      <Link to={rest.to} onClick={rest.onNavigate} className={rowClass}>
        {children}
      </Link>
    ) : (
      <button type="button" onClick={rest.onClick} className={rowClass}>
        {children}
      </button>
    );

  if (!collapsed) return content;

  return (
    <Tooltip delayDuration={200}>
      <TooltipTrigger asChild>{content}</TooltipTrigger>
      <TooltipContent side="right" sideOffset={10}>
        {label}
      </TooltipContent>
    </Tooltip>
  );
}

function NavLinks({ collapsed = false, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  const { pathname } = useLocation();
  return (
    <nav className="flex flex-col gap-1">
      {NAV.map(({ to, label, icon: Icon }) => {
        const active = pathname === to;
        return (
          <NavRow key={to} as="link" to={to} onNavigate={onNavigate} active={active} collapsed={collapsed} label={label}>
            {active && (
              <span
                className={cn(
                  "animate-auth-icon-pop absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-primary",
                  collapsed && "hidden",
                )}
              />
            )}
            <Icon className={cn("h-4 w-4 shrink-0 transition-transform duration-200 group-hover:scale-110", active && "text-primary")} strokeWidth={2.2} />
            {!collapsed && label}
          </NavRow>
        );
      })}
      <AccentNavTrigger collapsed={collapsed} />
    </nav>
  );
}

/** Deterministic initials + gradient for a broker/prop-firm name, so the switcher always has a mark. */
function brokerMark(broker: string): { initials: string; color: string } {
  const palette = [
    "from-sky-400 to-blue-600", "from-emerald-400 to-teal-600", "from-violet-400 to-purple-600",
    "from-orange-400 to-red-500", "from-cyan-400 to-sky-600", "from-pink-400 to-rose-600",
    "from-amber-400 to-orange-600", "from-indigo-400 to-violet-600",
  ];
  const clean = broker.trim() || "?";
  let hash = 0;
  for (let i = 0; i < clean.length; i++) hash = (hash * 31 + clean.charCodeAt(i)) >>> 0;
  return { initials: clean.slice(0, 2).toUpperCase(), color: palette[hash % palette.length] };
}

function AccountMark({ broker, className }: { broker: string; className?: string }) {
  const { initials, color } = brokerMark(broker);
  return (
    <span
      className={cn(
        "flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-[10px] font-semibold text-white",
        color,
        className,
      )}
    >
      {initials}
    </span>
  );
}

/**
 * Sidebar account switcher — shows the account currently in scope and lets the user swap it.
 * Picking a different account here re-scopes the Dashboard, Analytics, Calendar, and Settings
 * pages to that account's broker, size, currency, and trades.
 */
function AccountBadge({ collapsed = false }: { collapsed?: boolean }) {
  const { accounts, active, setActiveAccount } = useActiveAccount();
  const { user, logout } = useAuth();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Switch account"
          className={cn(
            "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-muted-foreground transition-all hover:bg-accent/60 hover:text-foreground",
            collapsed && "justify-center px-0",
          )}
        >
          <AccountMark broker={active.broker} />
          {!collapsed && (
            <>
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block truncate text-sm font-medium text-foreground">{active.name}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {active.broker} · {money(active.accountSize, active.currency)}
                </span>
              </span>
              <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 opacity-50" />
            </>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" side={collapsed ? "right" : "top"} sideOffset={10} className="w-72">
        <DropdownMenuLabel className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
          Switch account
        </DropdownMenuLabel>
        {accounts.map((acc) => (
          <DropdownMenuItem
            key={acc.id}
            className="gap-2.5 py-2"
            onSelect={() => setActiveAccount(acc.id)}
          >
            <AccountMark broker={acc.broker} />
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-sm font-medium">{acc.name}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {acc.broker} · {money(acc.accountSize, acc.currency)}
              </span>
            </span>
            {acc.status !== "active" && (
              <Badge variant="outline" className="shrink-0 py-0 text-[9px] capitalize">
                {acc.status}
              </Badge>
            )}
            {acc.id === active.id && <Check className="h-4 w-4 shrink-0 text-primary" />}
          </DropdownMenuItem>
        ))}
        {user && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="font-normal">
              <p className="truncate text-sm font-medium">{user.name}</p>
              <p className="truncate text-xs text-muted-foreground" title={user.email}>
                {user.email}
              </p>
            </DropdownMenuLabel>
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={logout}
          className="gap-2 text-destructive focus:text-destructive"
        >
          <LogOut className="h-4 w-4" />
          Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function SidebarCollapseToggle({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  return (
    <NavRow as="button" onClick={onToggle} active={false} collapsed={collapsed} label="Expand">
      {collapsed ? (
        <PanelLeftOpen className="h-4 w-4 shrink-0" strokeWidth={2.2} />
      ) : (
        <PanelLeftClose className="h-4 w-4 shrink-0" strokeWidth={2.2} />
      )}
      {!collapsed && "Collapse"}
    </NavRow>
  );
}

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";
  return (
    <button
      onClick={toggleTheme}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Switch to light mode" : "Switch to dark mode"}
      className="group press relative grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-xl border border-border/70 bg-surface-2/60 text-muted-foreground shadow-sm transition-colors hover:border-primary/40 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      <Sun
        className={cn(
          "absolute h-4 w-4 transition-all duration-300",
          isDark ? "rotate-90 scale-0 opacity-0" : "rotate-0 scale-100 opacity-100",
        )}
        strokeWidth={2.2}
      />
      <Moon
        className={cn(
          "absolute h-4 w-4 transition-all duration-300",
          isDark ? "rotate-0 scale-100 opacity-100" : "-rotate-90 scale-0 opacity-0",
        )}
        strokeWidth={2.2}
      />
    </button>
  );
}

/**
 * Tracks scroll position of the given scrollable element (not the window) — the content
 * pane scrolls internally now, like Claude's own layout, so the header shadow needs to
 * react to that pane's scrollTop instead of window.scrollY.
 */
function useScrolled(ref: RefObject<HTMLElement | null>, threshold = 4) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onScroll = () => setScrolled(el.scrollTop > threshold);
    onScroll();
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, [ref, threshold]);
  return scrolled;
}

export function AppShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(getInitialCollapsed);
  const contentRef = useRef<HTMLDivElement>(null);
  const scrolled = useScrolled(contentRef);

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_COLLAPSE_KEY, collapsed ? "1" : "0");
    } catch {
      /* storage unavailable */
    }
  }, [collapsed]);

  const sidebarWidth = collapsed ? SIDEBAR_WIDTH_COLLAPSED : SIDEBAR_WIDTH_EXPANDED;

  return (
    <TooltipProvider>
      {/*
        Whole-app frame is one fixed-height flex row, like Claude's own layout: the sidebar
        is a normal flex child that never scrolls, and only the content pane on the right
        (contentRef) scrolls internally. Nothing here relies on `position: fixed` for the
        sidebar, so it can't get carried away by a scrolling ancestor.
      */}
      <div className="flex h-dvh w-full overflow-hidden bg-background">
        {/* Desktop sidebar */}
        <aside
          style={{ width: sidebarWidth }}
          className="hidden h-dvh shrink-0 flex-col overflow-y-auto border-r border-border/70 bg-sidebar py-5 transition-[width] duration-200 lg:flex"
        >
          <div className="flex flex-col gap-7 px-4">
            <Logo compact={collapsed} />
            <NavLinks collapsed={collapsed} />
          </div>
          <div className="mt-auto flex shrink-0 flex-col gap-3 px-4 pt-3">
            <AccountBadge collapsed={collapsed} />
            <div className="border-t border-border/70 pt-3">
              <SidebarCollapseToggle collapsed={collapsed} onToggle={() => setCollapsed((c) => !c)} />
            </div>
          </div>
        </aside>

        {/* Mobile drawer */}
        {open && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <button
              aria-label="Close menu"
              className="absolute inset-0 bg-background/80 backdrop-blur-sm"
              onClick={() => setOpen(false)}
            />
            <div className="absolute inset-y-0 left-0 flex h-dvh w-[260px] flex-col border-r border-border bg-sidebar py-5">
              <div className="flex flex-col gap-7 overflow-y-auto px-4">
                <div className="flex items-center justify-between">
                  <Logo />
                  <button onClick={() => setOpen(false)} aria-label="Close menu">
                    <X className="h-5 w-5 text-muted-foreground" />
                  </button>
                </div>
                <NavLinks onNavigate={() => setOpen(false)} />
              </div>
              <div className="mt-auto shrink-0 px-4 pt-3">
                <AccountBadge />
              </div>
            </div>
          </div>
        )}

        {/* Content pane — this is the ONLY thing that scrolls; the sidebar above is untouched by it */}
        <div ref={contentRef} className="h-dvh min-w-0 flex-1 overflow-y-auto">
          <header
            className={cn(
              "sticky top-0 z-30 border-b bg-background/85 backdrop-blur-xl transition-shadow duration-300",
              scrolled ? "border-border shadow-[0_8px_24px_-20px_oklch(0_0_0/0.6)]" : "border-border/70",
            )}
          >
            <div className="flex flex-wrap items-center gap-3 px-4 py-4 sm:px-6 lg:px-8">
              <button
                className="press grid h-9 w-9 place-items-center rounded-lg border border-border transition-colors hover:bg-accent lg:hidden"
                onClick={() => setOpen(true)}
                aria-label="Open menu"
              >
                <PanelLeftOpen className="h-4 w-4" strokeWidth={2.2} />
              </button>
              <div className="min-w-0 flex-1">
                <h1 className="truncate font-display text-lg font-bold sm:text-xl">{title}</h1>
                {subtitle && (
                  <p className="truncate text-xs text-muted-foreground sm:text-sm">{subtitle}</p>
                )}
              </div>
              {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
              <ThemeToggle />
            </div>
          </header>
          <main className="px-4 py-6 sm:px-6 lg:px-8">{children}</main>
        </div>
      </div>
    </TooltipProvider>
  );
}
