import { Check, Moon, Palette, Sun } from "lucide-react";
import { Label } from "@/components/ui/label";
import { useTheme } from "@/lib/theme";
import { useAccent, ACCENTS } from "@/lib/accent";
import { cn } from "@/lib/utils";
import { SettingsCard } from "../shared";

export function AppearanceSection() {
  const { theme, setTheme } = useTheme();
  const { accent, setAccent } = useAccent();

  return (
    <div className="space-y-4">
      <SettingsCard title="Appearance" hint="Synced across every page in the terminal" icon={Palette}>
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>Theme</Label>
            <div className="inline-flex w-full rounded-lg border border-border bg-surface-2/40 p-1">
              <button
                type="button"
                onClick={() => setTheme("dark")}
                className={cn(
                  "flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                  theme === "dark" ? "bg-accent text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Moon className="h-3.5 w-3.5" /> Dark
              </button>
              <button
                type="button"
                onClick={() => setTheme("light")}
                className={cn(
                  "flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                  theme === "light" ? "bg-accent text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Sun className="h-3.5 w-3.5" /> Light
              </button>
            </div>
          </div>
          <div className="space-y-2">
            <Label>Accent color</Label>
            <div className="flex flex-wrap gap-2.5">
              {ACCENTS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  title={opt.label}
                  aria-label={opt.label}
                  onClick={() => setAccent(opt.value)}
                  className={cn(
                    "grid h-8 w-8 shrink-0 place-items-center rounded-full ring-2 ring-offset-2 ring-offset-background transition-transform hover:scale-110",
                    accent === opt.value ? "ring-primary" : "ring-transparent",
                  )}
                  style={{ background: `linear-gradient(135deg, ${opt.dots[0]}, ${opt.dots[1]})` }}
                >
                  {accent === opt.value && <Check className="h-3.5 w-3.5 text-white drop-shadow" strokeWidth={3} />}
                </button>
              ))}
            </div>
          </div>
        </div>
      </SettingsCard>
    </div>
  );
}
