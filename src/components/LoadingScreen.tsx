import { LineChart } from "lucide-react";

/**
 * Shown for the brief moment while auth/store state hydrates from
 * storage. Replaces a blank white/black flash with a branded,
 * unhurried loading moment consistent with the rest of the app.
 */
export function LoadingScreen() {
  return (
    <div className="grid min-h-screen place-items-center bg-background">
      <div className="animate-auth-rise flex flex-col items-center gap-4">
        <div className="relative grid h-11 w-11 place-items-center rounded-xl bg-primary/15 ring-1 ring-primary/30">
          <LineChart className="h-5 w-5 text-primary" strokeWidth={2.5} />
        </div>
        <div className="spinner-premium" role="status" aria-label="Loading" />
      </div>
    </div>
  );
}
