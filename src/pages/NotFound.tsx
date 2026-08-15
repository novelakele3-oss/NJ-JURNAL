import { Link } from "react-router-dom";
import { Compass, LineChart } from "lucide-react";
import { usePageTitle } from "@/hooks/use-page-title";
import { Button } from "@/components/ui/button";

export function NotFoundPage() {
  usePageTitle("Page not found");
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4">
      <div
        aria-hidden
        className="animate-auth-drift pointer-events-none absolute -top-24 left-1/2 h-[420px] w-[420px] -translate-x-1/2 rounded-full bg-primary/10 blur-3xl"
      />
      <div className="animate-auth-card-in relative max-w-md text-center">
        <div className="empty-icon-float mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-primary/12 ring-1 ring-primary/25">
          <Compass className="h-6 w-6 text-primary" strokeWidth={2} />
        </div>
        <p className="num mt-6 text-7xl font-bold tracking-tight text-foreground">404</p>
        <h1 className="mt-2 font-display text-xl font-semibold text-foreground">This chart doesn't exist</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved. Let's get you back to
          familiar ground.
        </p>
        <div className="mt-7 flex items-center justify-center gap-2">
          <Button asChild>
            <Link to="/">
              <LineChart className="h-4 w-4" /> Back to dashboard
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
