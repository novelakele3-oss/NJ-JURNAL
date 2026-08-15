import { useCallback, useEffect, useState } from "react";

/**
 * Lightweight local "premium" flag. This app has no billing backend, so
 * this simply persists a demo entitlement flag on-device (same pattern as
 * the accent/theme preferences) — it lets premium-gated UI (like the Mood
 * Curve) be unlocked for preview without wiring up real payments.
 */
const KEY = "njp_premium_v1";

export function usePremium() {
  const [isPremium, setIsPremiumState] = useState<boolean>(() => {
    try {
      return localStorage.getItem(KEY) === "1";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(KEY, isPremium ? "1" : "0");
    } catch {
      /* storage unavailable */
    }
  }, [isPremium]);

  const setIsPremium = useCallback((v: boolean) => setIsPremiumState(v), []);

  return { isPremium, setIsPremium };
}
