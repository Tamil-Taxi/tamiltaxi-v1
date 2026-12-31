"use client";

import { useState } from "react";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { docFileHref, isPdf } from "@/lib/files";
import { cn } from "@/lib/utils";

/**
 * A button that opens a stored photo or document in a popup, never a new tab. A click on the image switches between
 * fitting the popup and its actual size. Only the close button or Esc closes it, like the document review.
 */
export function FileViewer({ file, label, className, children }: { file: string; label: string; className?: string; children: React.ReactNode }) {
  const [isOpen, setOpen] = useState(false);
  const [isZoomed, setZoomed] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-label={`Open ${label}`}
        className={cn("cursor-pointer", className)}
        onClick={() => {
          setZoomed(false);
          setOpen(true);
        }}
      >
        {children}
      </button>
      <Dialog open={isOpen} onOpenChange={setOpen}>
        <DialogContent onInteractOutside={(e) => e.preventDefault()} className="flex h-[94vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-[94vw]">
          <div className="border-b px-5 py-3 pr-12">
            <DialogTitle>{label}</DialogTitle>
            <DialogDescription className="sr-only">Stored photo or document</DialogDescription>
          </div>
          {isPdf(file) ? (
            <iframe src={docFileHref(file)} title={label} className="min-h-0 w-full flex-1 bg-white" />
          ) : (
            <div className={cn("min-h-0 flex-1 overflow-auto bg-navy-900/95 p-3", !isZoomed && "flex items-center justify-center")}>
              <button
                type="button"
                aria-label={isZoomed ? "Fit to the popup" : "Show at actual size"}
                onClick={() => setZoomed(!isZoomed)}
                className={cn(isZoomed ? "mx-auto block w-max cursor-zoom-out" : "flex h-full max-w-full cursor-zoom-in items-center justify-center")}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- private, token-proxied file */}
                <img src={docFileHref(file)} alt={label} className={cn("rounded-md", isZoomed ? "max-w-none" : "max-h-full max-w-full object-contain")} />
              </button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
