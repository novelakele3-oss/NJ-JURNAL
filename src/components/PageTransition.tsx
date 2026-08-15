import type { ReactNode } from "react";
import { useLocation } from "react-router-dom";

/**
 * Wraps routed content so each navigation gets a brief, restrained
 * fade-and-rise instead of an abrupt cut. Keying on the pathname remounts
 * the subtree on route change, which is what lets the CSS animation
 * (`animate-page-in`) replay every time — it respects
 * `prefers-reduced-motion` via the rule in styles.css.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const location = useLocation();
  return (
    <div key={location.pathname} className="animate-page-in">
      {children}
    </div>
  );
}
