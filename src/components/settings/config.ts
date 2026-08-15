import {
  Bell,
  Database,
  Fingerprint,
  Palette,
  ShieldAlert,
  SlidersHorizontal,
  Trophy,
  User,
  Wallet,
  Wrench,
  type LucideIcon,
} from "lucide-react";

export type SettingsSectionId =
  | "profile"
  | "trading-preferences"
  | "risk-management"
  | "prop-firm"
  | "accounts"
  | "appearance"
  | "notifications"
  | "data-backup"
  | "security"
  | "advanced";

export type SettingsSectionMeta = {
  id: SettingsSectionId;
  label: string;
  /** Short line shown under the label on desktop nav rows and in the mobile sheet. */
  hint: string;
  icon: LucideIcon;
};

export const SETTINGS_SECTIONS: SettingsSectionMeta[] = [
  { id: "profile", label: "Profile", hint: "Name & identity", icon: User },
  { id: "trading-preferences", label: "Trading Preferences", hint: "Size, currency, risk", icon: SlidersHorizontal },
  { id: "risk-management", label: "Risk Management", hint: "Loss limits & sizing", icon: ShieldAlert },
  { id: "prop-firm", label: "Prop Firm / Challenge", hint: "Objectives & phase", icon: Trophy },
  { id: "accounts", label: "Accounts", hint: "Connected accounts", icon: Wallet },
  { id: "appearance", label: "Appearance", hint: "Theme & accent", icon: Palette },
  { id: "notifications", label: "Notifications", hint: "Alerts & summaries", icon: Bell },
  { id: "data-backup", label: "Data & Backup", hint: "Export, reset, backups", icon: Database },
  { id: "security", label: "Security", hint: "Privacy & confirmations", icon: Fingerprint },
  { id: "advanced", label: "Advanced", hint: "Developer & experimental", icon: Wrench },
];

export const DEFAULT_SETTINGS_SECTION: SettingsSectionId = "profile";

export function isSettingsSectionId(value: string | null | undefined): value is SettingsSectionId {
  return !!value && SETTINGS_SECTIONS.some((s) => s.id === value);
}
