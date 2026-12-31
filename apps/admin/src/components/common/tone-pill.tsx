import type { DispatchTone } from "@/lib/dispatch";
import { cn } from "@/lib/utils";

const TONE: Record<DispatchTone, string> = {
  success: "bg-success-tint text-success-text",
  warning: "bg-warning-tint text-warning-text",
  error: "bg-error-tint text-error",
  brand: "bg-coral-50 text-coral-700",
  neutral: "bg-info-tint text-navy-700",
  muted: "bg-muted text-muted-foreground",
};

/** How a dispatch offer ended (trip page and driver page). */
export function TonePill({ tone, title, children }: { tone: DispatchTone; title?: string; children: React.ReactNode }) {
  return (
    <span title={title} className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium whitespace-nowrap", TONE[tone])}>
      {children}
    </span>
  );
}
