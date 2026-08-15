import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import { useStore } from "@/lib/store";
import { LoadingScreen } from "@/components/LoadingScreen";

export function ProtectedRoute() {
  const { user, hydrated: authHydrated } = useAuth();
  const { state, hydrated: storeHydrated } = useStore();
  const location = useLocation();

  if (!authHydrated || !storeHydrated) return <LoadingScreen />;

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (!state.onboarded && location.pathname !== "/onboarding") {
    return <Navigate to="/onboarding" replace />;
  }

  return <Outlet />;
}
