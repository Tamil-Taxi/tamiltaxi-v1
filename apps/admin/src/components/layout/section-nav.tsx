import type { LucideIcon } from "lucide-react";
import Link from "next/link";

import { cn } from "@/lib/utils";

/** A row of a section menu; a button in it (Settings › Login & security) has the same look. */
export const SECTION_ITEM =
  "group/item relative flex w-full items-center gap-2.5 overflow-hidden rounded-xl px-2 py-1.5 text-left text-sm font-medium text-navy-700 transition-colors duration-200 hover:text-navy-900";

/** What a row holds: the logo-coloured wash that eases in on the open page, the icon on a tile, label and counter. */
export function SectionItemBody({ label, icon: Icon, badge, isActive = false }: { label: string; icon?: LucideIcon; badge?: React.ReactNode; isActive?: boolean }) {
  return (
    <>
      <span
        className={cn(
          "absolute inset-0 rounded-xl transition-opacity duration-300",
          isActive ? "brand-active animate-in fade-in zoom-in-95 motion-reduce:animate-none" : "bg-muted opacity-0 group-hover/item:opacity-100",
        )}
        aria-hidden
      />
      {Icon && (
        <span
          className={cn(
            "relative flex size-7 shrink-0 items-center justify-center rounded-lg transition-all duration-300 group-hover/item:scale-110 motion-reduce:transform-none",
            isActive ? "brand-tile shadow-sm" : "bg-muted text-navy-700 group-hover/item:bg-card group-hover/item:text-coral-600 group-hover/item:shadow-sm",
          )}
        >
          <Icon className="size-4" aria-hidden />
        </span>
      )}
      <span className="relative flex-1 transition-transform duration-200 group-hover/item:translate-x-0.5 motion-reduce:transform-none">{label}</span>
      {badge && <span className="relative">{badge}</span>}
    </>
  );
}

export function SectionLink({ href, isActive, ...body }: { href: string; label: string; icon?: LucideIcon; badge?: React.ReactNode; isActive: boolean }) {
  return (
    <Link href={href} aria-current={isActive ? "page" : undefined} className={cn(SECTION_ITEM, isActive && "font-semibold text-navy-900")}>
      <SectionItemBody {...body} isActive={isActive} />
    </Link>
  );
}

/** Slides a menu row or group in, each a little after the one before it ([index]). */
export function SlideIn({ index, className, children }: { index: number; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("animate-in duration-300 fill-mode-backwards fade-in slide-in-from-left-3 motion-reduce:animate-none", className)} style={{ animationDelay: `${index * 45}ms` }}>
      {children}
    </div>
  );
}

/** The menu beside a section's pages, full height under the top bar. [className] sets from which width it shows. */
export function SectionAside({ title, icon: Icon, className, children }: { title: string; icon: LucideIcon; className?: string; children: React.ReactNode }) {
  return (
    <aside className={cn("sticky top-16 hidden h-[calc(100vh-4rem)] self-start overflow-x-hidden overflow-y-auto border-r bg-linear-to-b from-navy-300/15 to-card to-40% px-3 py-5", className)}>
      <p className="mb-4 flex items-center gap-2.5 px-2 font-heading text-base font-semibold text-navy-900">
        <span className="flex size-8 items-center justify-center brand-tile rounded-lg shadow-sm">
          <Icon className="size-4.5" aria-hidden />
        </span>
        {title}
      </p>
      {children}
    </aside>
  );
}
