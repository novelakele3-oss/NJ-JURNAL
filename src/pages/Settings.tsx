import { useMemo, type ComponentType } from "react";
import { useSearchParams } from "react-router-dom";
import { AppShell } from "@/components/AppShell";
import { Skeleton } from "@/components/ui/skeleton";
import { useActiveAccount } from "@/lib/accounts";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { usePageTitle } from "@/hooks/use-page-title";
import { SettingsNavDesktop, SettingsNavMobile } from "@/components/settings/SettingsNav";
import { SettingsHeaderActions } from "@/components/settings/SettingsHeader";
import { useSaveStatus } from "@/components/settings/shared";
import {
  DEFAULT_SETTINGS_SECTION,
  isSettingsSectionId,
  SETTINGS_SECTIONS,
  type SettingsSectionId,
} from "@/components/settings/config";
import { ProfileSection } from "@/components/settings/sections/ProfileSection";
import { TradingPreferencesSection } from "@/components/settings/sections/TradingPreferencesSection";
import { RiskManagementSection } from "@/components/settings/sections/RiskManagementSection";
import { PropFirmSection } from "@/components/settings/sections/PropFirmSection";
import { AccountsSection } from "@/components/settings/sections/AccountsSection";
import { AppearanceSection } from "@/components/settings/sections/AppearanceSection";
import { NotificationsSection } from "@/components/settings/sections/NotificationsSection";
import { DataBackupSection } from "@/components/settings/sections/DataBackupSection";
import { SecuritySection } from "@/components/settings/sections/SecuritySection";
import { AdvancedSection } from "@/components/settings/sections/AdvancedSection";

const SECTION_COMPONENTS: Record<SettingsSectionId, ComponentType> = {
  profile: ProfileSection,
  "trading-preferences": TradingPreferencesSection,
  "risk-management": RiskManagementSection,
  "prop-firm": PropFirmSection,
  accounts: AccountsSection,
  appearance: AppearanceSection,
  notifications: NotificationsSection,
  "data-backup": DataBackupSection,
  security: SecuritySection,
  advanced: AdvancedSection,
};

function SettingsSkeleton() {
  return (
    <AppShell title="Settings">
      <div className="flex gap-8">
        <div className="hidden w-64 shrink-0 flex-col gap-1.5 lg:flex">
          {Array.from({ length: 10 }).map((_, i) => (
            <Skeleton key={i} className="h-11 w-full rounded-xl" />
          ))}
        </div>
        <div className="min-w-0 flex-1 space-y-4">
          <Skeleton className="h-11 w-full rounded-xl lg:hidden" />
          <div className="panel space-y-4 p-5">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-2/3" />
          </div>
        </div>
      </div>
    </AppShell>
  );
}

export function SettingsPage() {
  usePageTitle("Settings");
  const { state, hydrated } = useStore();
  const { active, isPrimary } = useActiveAccount();
  const [searchParams, setSearchParams] = useSearchParams();

  const sectionParam = searchParams.get("section");
  const activeSection: SettingsSectionId = isSettingsSectionId(sectionParam)
    ? sectionParam
    : DEFAULT_SETTINGS_SECTION;

  const setActiveSection = (id: SettingsSectionId) => {
    const next = new URLSearchParams(searchParams);
    next.set("section", id);
    setSearchParams(next, { replace: false });
  };

  // Only the settings-relevant slices of state drive the "saving" indicator — trades and
  // journal entries change from other pages and shouldn't make this screen look dirty.
  const saveDep = useMemo(
    () => ({
      profile: state.profile,
      preferences: state.preferences,
      manualAccounts: state.manualAccounts,
      activeAccountId: state.activeAccountId,
    }),
    [state.profile, state.preferences, state.manualAccounts, state.activeAccountId],
  );
  const { status, lastSaved } = useSaveStatus(saveDep);

  if (!hydrated) {
    return <SettingsSkeleton />;
  }

  const ActiveSection = SECTION_COMPONENTS[activeSection];
  const activeMeta = SETTINGS_SECTIONS.find((s) => s.id === activeSection);
  const accountLabel = isPrimary ? active.name : `${active.name} · ${active.broker}`;

  return (
    <AppShell
      title="Settings"
      subtitle="Configure your trading profile, risk rules, and workspace preferences."
      actions={<SettingsHeaderActions accountLabel={accountLabel} status={status} lastSaved={lastSaved} />}
    >
      <div className="flex gap-8">
        <SettingsNavDesktop active={activeSection} onSelect={setActiveSection} />

        <div className="min-w-0 flex-1">
          <div className="mb-4 lg:hidden">
            <SettingsNavMobile active={activeSection} onSelect={setActiveSection} />
          </div>

          <div className="mb-4 hidden items-baseline gap-x-2 lg:flex">
            <h2 className="font-display text-base font-bold tracking-tight">{activeMeta?.label}</h2>
            <span className="text-xs text-muted-foreground">{activeMeta?.hint}</span>
          </div>

          <div
            key={activeSection}
            className={cn("animate-in fade-in slide-in-from-bottom-1 duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]")}
          >
            <ActiveSection />
          </div>
        </div>
      </div>
    </AppShell>
  );
}
