import { toast } from "sonner";
import { Activity, Bell, RotateCcw, ShieldAlert, TrendingUp } from "lucide-react";
import { DEFAULT_PREFERENCES, useStore, type NotificationPreferences } from "@/lib/store";
import { ActionRow, SettingsCard, ToggleRow } from "../shared";

/**
 * In-app notification preferences, grouped by what this app actually notifies about.
 * There's no browser push, email, or SMS delivery here — everything renders inside
 * the product itself, so only categories with a real, wired-up preference are shown.
 * There's currently no journal-reminder feature in the app, so that category is
 * intentionally omitted rather than faked.
 */
export function NotificationsSection() {
  const { state, update } = useStore();
  const notif = state.preferences.notifications;
  const setNotif = (patch: Partial<NotificationPreferences>) =>
    update({ preferences: { ...state.preferences, notifications: { ...notif, ...patch } } });

  const resetNotifications = () => {
    update({ preferences: { ...state.preferences, notifications: DEFAULT_PREFERENCES.notifications } });
    toast.success("Notification preferences reset to default");
  };

  return (
    <div className="space-y-4">
      <SettingsCard title="Trade activity" hint="Notify while a logged trade is in play" icon={Activity}>
        <ToggleRow
          title="Trade alerts"
          description="Notify when a trade you logged hits its stop or target"
          checked={notif.tradeAlerts}
          onCheckedChange={(v) => setNotif({ tradeAlerts: v })}
        />
      </SettingsCard>

      <SettingsCard title="Risk warnings" hint="Notify when a guardrail is crossed" icon={ShieldAlert}>
        <ToggleRow
          title="Risk breach alerts"
          description="Notify when a daily or weekly loss limit from Risk Management is crossed"
          checked={notif.riskBreachAlerts}
          onCheckedChange={(v) => setNotif({ riskBreachAlerts: v })}
        />
      </SettingsCard>

      <SettingsCard title="Performance reminders" hint="Recurring recaps of your trading" icon={TrendingUp}>
        <ToggleRow
          title="Daily summary"
          description="A short recap of the day's trades and P&L"
          checked={notif.dailySummary}
          onCheckedChange={(v) => setNotif({ dailySummary: v })}
        />
        <ToggleRow
          title="Weekly report"
          description="A longer performance breakdown at the end of each week"
          checked={notif.weeklyReport}
          onCheckedChange={(v) => setNotif({ weeklyReport: v })}
        />
      </SettingsCard>

      <SettingsCard title="System notifications" hint="How in-app notifications are delivered" icon={Bell}>
        <ToggleRow
          title="Sound"
          description="Play a sound alongside in-app notifications"
          checked={notif.soundEnabled}
          onCheckedChange={(v) => setNotif({ soundEnabled: v })}
        />
      </SettingsCard>

      <SettingsCard title="Reset" hint="Back to the built-in defaults" icon={RotateCcw} className="space-y-2.5">
        <ActionRow
          icon={RotateCcw}
          title="Reset notification preferences"
          description="Restores trade alerts, risk warnings, summaries, and sound to their default state."
          actionLabel="Reset"
          confirmTitle="Reset notification preferences?"
          confirmDescription="This restores every toggle on this page to its default value. It doesn't affect trades, journal entries, or any other settings."
          onAction={resetNotifications}
        />
      </SettingsCard>
    </div>
  );
}
