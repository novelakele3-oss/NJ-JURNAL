import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type Accent = "amber" | "classic" | "forest" | "orchid" | "graphite";

export const ACCENTS: { value: Accent; label: string; dots: [string, string] }[] = [
  { value: "amber", label: "Amber", dots: ["#fbbf24", "#d97706"] },
  { value: "classic", label: "Classic", dots: ["#10b981", "#f43f5e"] },
  { value: "forest", label: "Forest", dots: ["#22c55e", "#ea580c"] },
  { value: "orchid", label: "Orchid", dots: ["#8b5cf6", "#ec4899"] },
  { value: "graphite", label: "Graphite", dots: ["#94a3b8", "#475569"] },
];

const STORAGE_KEY = "njp_accent_v1";
const DEFAULT_ACCENT: Accent = "graphite";

type Ctx = {
  accent: Accent;
  setAccent: (a: Accent) => void;
};

const AccentContext = createContext<Ctx | null>(null);

function getInitialAccent(): Accent {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored && ACCENTS.some((a) => a.value === stored)) return stored as Accent;
  } catch {
    /* storage unavailable */
  }
  return DEFAULT_ACCENT;
}

function applyAccent(accent: Accent) {
  document.documentElement.setAttribute("data-accent", accent);
}

export function AccentProvider({ children }: { children: ReactNode }) {
  const [accent, setAccentState] = useState<Accent>(() =>
    typeof document !== "undefined" ? getInitialAccent() : DEFAULT_ACCENT,
  );

  useEffect(() => {
    applyAccent(accent);
    try {
      localStorage.setItem(STORAGE_KEY, accent);
    } catch {
      /* quota / unavailable */
    }
  }, [accent]);

  const setAccent = useCallback((a: Accent) => setAccentState(a), []);

  const value = useMemo<Ctx>(() => ({ accent, setAccent }), [accent, setAccent]);

  return <AccentContext.Provider value={value}>{children}</AccentContext.Provider>;
}

export function useAccent() {
  const ctx = useContext(AccentContext);
  if (!ctx) throw new Error("useAccent must be used inside AccentProvider");
  return ctx;
}
