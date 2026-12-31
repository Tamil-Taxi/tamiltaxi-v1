"use client";

import { CheckIcon, MonitorIcon, MoonIcon, PaletteIcon, RotateCcwIcon, SparklesIcon, SunIcon, type LucideIcon } from "lucide-react";
import { useSyncExternalStore } from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/common/page";
import { Button } from "@/components/ui/button";
import { ACCENTS, APPEARANCE_EVENT, APPEARANCE_KEY, DEFAULT_APPEARANCE, SHADES, readAppearance, type Appearance, type Mode } from "@/lib/appearance";
import { cn } from "@/lib/utils";

const MODE_CARDS: readonly { key: Mode; label: string; hint: string; icon: LucideIcon }[] = [
  { key: "light", label: "Light", hint: "Bright, for daytime", icon: SunIcon },
  { key: "dark", label: "Dark", hint: "Easier on the eyes at night", icon: MoonIcon },
  { key: "system", label: "System", hint: "Follows this device", icon: MonitorIcon },
];

function subscribe(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  window.addEventListener(APPEARANCE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(APPEARANCE_EVENT, onChange);
  };
}

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(APPEARANCE_KEY);
  } catch {
    return null;
  }
}

function save(next: Appearance): void {
  try {
    window.localStorage.setItem(APPEARANCE_KEY, JSON.stringify(next));
  } catch {
    toast.error("This browser blocks saving, so the appearance can't be changed here");
  }
  window.dispatchEvent(new Event(APPEARANCE_EVENT));
}

function Choice({ isActive, onPick, className, children }: { isActive: boolean; onPick: () => void; className?: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={isActive}
      onClick={onPick}
      className={cn(
        "relative rounded-xl border bg-card p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md motion-reduce:transform-none",
        isActive && "border-coral-600 ring-3 ring-coral-600/20",
        className,
      )}
    >
      {children}
      {isActive && (
        <span className="absolute top-4 right-4 inline-flex animate-in items-center gap-1 rounded-full bg-coral-50 px-2 py-0.5 text-xs font-medium text-coral-700 fade-in zoom-in-75 motion-reduce:animate-none">
          <CheckIcon className="size-3" aria-hidden /> Active
        </span>
      )}
    </button>
  );
}

/** Settings › Appearance: every pick applies at once and is kept in this browser only. */
export function AppearanceForm() {
  const current = readAppearance(useSyncExternalStore(subscribe, readRaw, () => null));
  const isDefault = current.mode === DEFAULT_APPEARANCE.mode && current.accent === DEFAULT_APPEARANCE.accent;
  return (
    <div className="max-w-5xl">
      <PageHeader
        title="Appearance"
        description="How this panel looks for you. Saved on this device only; changes apply at once."
        actions={
          <Button variant="outline" disabled={isDefault} onClick={() => save(DEFAULT_APPEARANCE)}>
            <RotateCcwIcon /> Reset to default
          </Button>
        }
      />
      <section className="mb-8">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-navy-900">
          <SunIcon className="size-4 text-muted-foreground" aria-hidden /> Mode
        </h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {MODE_CARDS.map(({ key, label, hint, icon: Icon }) => (
            <Choice key={key} isActive={current.mode === key} onPick={() => save({ ...current, mode: key })}>
              <span className="flex size-10 items-center justify-center rounded-full bg-muted text-navy-700">
                <Icon className="size-5" aria-hidden />
              </span>
              <span className="mt-3 block text-sm font-semibold text-navy-900">{label}</span>
              <span className="block text-xs text-muted-foreground">{hint}</span>
            </Choice>
          ))}
        </div>
      </section>
      <section className="mb-8">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-navy-900">
          <PaletteIcon className="size-4 text-muted-foreground" aria-hidden /> Accent colour
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {ACCENTS.map((a) => (
            <Choice key={a.key} isActive={current.accent === a.key} onPick={() => save({ ...current, accent: a.key })}>
              <span className="block size-10 rounded-full shadow-sm" style={{ background: `linear-gradient(135deg, ${a.color}, ${a.shade})` }} aria-hidden />
              <span className="mt-3 block text-sm font-semibold text-navy-900">{a.label}</span>
              <span className="block text-xs text-muted-foreground">{a.description}</span>
              <span className="mt-3 flex h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                <span className="w-4/5" style={{ background: a.color }} />
                <span className="w-1/12" style={{ background: a.shade }} />
              </span>
            </Choice>
          ))}
        </div>
      </section>
      <section>
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-navy-900">
          <SparklesIcon className="size-4 text-muted-foreground" aria-hidden /> Shaded colours
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SHADES.map((a) => {
            const gradient = `linear-gradient(110deg, ${a.colors.join(", ")})`;
            return (
              <Choice key={a.key} isActive={current.accent === a.key} onPick={() => save({ ...current, accent: a.key })} className="overflow-hidden pt-24">
                <span className="absolute inset-x-0 top-0 h-20" style={{ background: gradient }} aria-hidden />
                <span className="block text-sm font-semibold text-navy-900">{a.label}</span>
                <span className="block text-xs text-muted-foreground">{a.description}</span>
              </Choice>
            );
          })}
        </div>
      </section>
    </div>
  );
}
