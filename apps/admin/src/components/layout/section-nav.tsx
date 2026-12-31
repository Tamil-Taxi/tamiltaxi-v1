import type { LucideIcon } from "lucide-react";
import Link from "next/link";

import { cn } from "@/lib/utils";

/** A row of a section menu; the buttons in it (Settings › Login & security) share the look. */
export const SECTION_ITEM = "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-navy-700 transition-colors hover:bg-muted hover:text-navy-900";

export function SectionLink({ href, label, icon: Icon, badge, isActive }: { href: string; label: string; icon?: LucideIcon; badge?: React.ReactNode; isActive: boolean }) {
  return (
    <Link
      href={href}
      aria-current={isActive ? "page" : undefined}
      className={cn(SECTION_ITEM, isActive && "bg-coral-50 text-coral-600 hover:bg-coral-50 hover:text-coral-600")}
    >
      {Icon && <Icon className="size-4 shrink-0" aria-hidden />}
      <span className="flex-1">{label}</span>
      {badge}
    </Link>
  );
}

/** The menu beside a section's pages, full height under the top bar. [className] sets from which width it shows. */
export function SectionAside({ title, icon: Icon, className, children }: { title: string; icon: LucideIcon; className?: string; children: React.ReactNode }) {
  return (
    <aside className={cn("sticky top-16 hidden h-[calc(100vh-4rem)] self-start overflow-y-auto border-r bg-card px-3 py-6", className)}>
      <p className="mb-3 flex items-center gap-2.5 px-2.5 font-heading font-semibold text-navy-900">
        <Icon className="size-4" aria-hidden /> {title}
      </p>
      {children}
    </aside>
  );
}
