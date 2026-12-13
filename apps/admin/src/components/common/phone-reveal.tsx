"use client";

import { EyeIcon, EyeOffIcon } from "lucide-react";
import { useState } from "react";

import { formatPhone, maskPhone } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * A phone number in a list: only its last 4 digits, and an eye button that shows the full number. The button appears
 * while the row (`group/row`) is hovered or the button has focus, always on touch screens, and sits above a row's
 * full-row link.
 */
export function PhoneReveal({ phone, className }: { phone: string | null | undefined; className?: string }) {
  const [isShown, setShown] = useState(false);
  const canReveal = !!phone && !phone.startsWith("deleted:");
  const label = isShown ? "Hide the number" : "Show the full number";
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap tabular-nums", className)}>
      {isShown ? formatPhone(phone) : maskPhone(phone)}
      {canReveal && (
        <button
          type="button"
          onClick={() => setShown((v) => !v)}
          aria-label={label}
          title={label}
          className={cn(
            "relative z-10 inline-flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-opacity hover:bg-muted hover:text-navy-900 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none [@media(hover:none)]:opacity-100",
            isShown ? "opacity-100" : "opacity-0 group-hover/row:opacity-100",
          )}
        >
          {isShown ? <EyeOffIcon className="size-3.5" aria-hidden /> : <EyeIcon className="size-3.5" aria-hidden />}
        </button>
      )}
    </span>
  );
}
