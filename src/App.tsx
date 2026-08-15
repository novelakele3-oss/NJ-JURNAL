import { Routes, Route } from "react-router-dom";
import { SpeedInsights } from "@vercel/speed-insights/react";
import { Toaster } from "@/components/ui/sonner";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { PageTransition } from "@/components/PageTransition";
import { AuthProvider } from "@/lib/auth";
import { StoreProvider } from "@/lib/store";
import { ThemeProvider } from "@/lib/theme";
import { AccentProvider } from "@/lib/accent";
import { LoginPage } from "@/pages/Login";
import { DashboardPage } from "@/pages/Dashboard";
import { TradesPage } from "@/pages/Trades";
import { RiskCalculatorPage } from "@/pages/RiskCalculator";
import { AnalyticsPage } from "@/pages/Analytics";
import { CalendarPage } from "@/pages/Calendar";
import { JournalPage } from "@/pages/Journal";
import { SettingsPage } from "@/pages/Settings";
import { OnboardingPage } from "@/pages/Onboarding";
import { NotFoundPage } from "@/pages/NotFound";

export default function App() {
  return (
    <ThemeProvider>
      <AccentProvider>
      <AuthProvider>
        <StoreProvider>
          <PageTransition>
            <Routes>
              <Route path="/login" element={<LoginPage />} />

              <Route element={<ProtectedRoute />}>
                <Route path="/onboarding" element={<OnboardingPage />} />
                <Route path="/" element={<DashboardPage />} />
                <Route path="/trades" element={<TradesPage />} />
                <Route path="/risk-calculator" element={<RiskCalculatorPage />} />
                <Route path="/analytics" element={<AnalyticsPage />} />
                <Route path="/calendar" element={<CalendarPage />} />
                <Route path="/journal" element={<JournalPage />} />
                <Route path="/settings" element={<SettingsPage />} />
              </Route>

              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </PageTransition>
          <Toaster position="top-right" />
          <SpeedInsights />
        </StoreProvider>
      </AuthProvider>
      </AccentProvider>
    </ThemeProvider>
  );
}
