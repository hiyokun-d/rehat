"use client";
// A modal sheet: slides up from the bottom on phones, centred card on wider screens. Esc, the
// close button or a tap outside closes it. Portalled to <body> because the header (where most
// triggers live) is a transformed, overflow-hidden box that would clip a fixed overlay.
import { X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/cn";

export function Sheet({
  open,
  onClose,
  label,
  title,
  className,
  children,
}: {
  open: boolean;
  onClose: () => void;
  /** Accessible name. */
  label: string;
  /** Optional visible title next to the close button. */
  title?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!open) return;
    // Capture phase + stop: Esc closes only this sheet, not the patient window under it.
    const k = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener("keydown", k, true);
    return () => window.removeEventListener("keydown", k, true);
  }, [open, onClose]);
  if (!mounted) return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="sheet"
          className="fixed inset-0 z-[10000] flex items-end justify-center bg-black/55 p-3 sm:items-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={label}
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ type: "spring", stiffness: 420, damping: 36 }}
            onClick={(e) => e.stopPropagation()}
            className={cn(
              "max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-(--radius-card) bg-surface p-3 shadow-2xl",
              className,
            )}
          >
            <div className="mb-2 flex items-center gap-2">
              <div className="min-w-0 flex-1 px-2 text-lg font-semibold">
                {title}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup"
                className="grid size-10 place-items-center rounded-full text-muted hover:bg-surface-2"
              >
                <X size={20} aria-hidden />
              </button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
