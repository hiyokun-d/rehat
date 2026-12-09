"use client";
// Card: fades up once when it first appears, then stays still. No layout animation (it scaled the
// text while content changed) and no hover lift (a whole table card moving under the mouse is
// distracting). Filter/shadow are not animated, so nothing is left behind on the element that
// could trap fixed-position children. `tone` adds a coloured edge for status cards.
import { ChevronDown, type LucideIcon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { cine } from "@/components/fx/springs";
import { cn } from "@/lib/cn";

const toneCls = {
  danger:
    "ring-2 ring-danger/60 shadow-[0_10px_30px_-12px_var(--color-danger)]",
  warning: "ring-2 ring-warning/50",
  success: "ring-2 ring-success/40",
  primary: "ring-2 ring-primary/40",
};

const iconToneCls = {
  danger: "bg-danger-soft text-danger",
  warning: "bg-warning-soft text-warning",
  success: "bg-success-soft text-success",
  primary: "bg-primary-soft text-primary",
};

export interface CardProps {
  title?: string;
  icon?: LucideIcon;
  actions?: React.ReactNode;
  className?: string;
  tone?: keyof typeof toneCls;
  /** Adds a chevron so the reader can collapse the card. */
  collapsible?: boolean;
  defaultOpen?: boolean;
  children: React.ReactNode;
}

export function Card({
  title,
  icon: Icon,
  actions,
  className,
  tone,
  collapsible = false,
  defaultOpen = true,
  children,
}: CardProps) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: cine }}
      className={cn(
        "min-w-0 rounded-(--radius-card) border border-border/60 bg-surface p-4 shadow-(--shadow-card) sm:p-5",
        tone && toneCls[tone],
        className,
      )}
    >
      {(title || actions || collapsible) && (
        <header className="mb-4 flex flex-wrap items-center justify-between gap-2">
          {collapsible ? (
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              className="flex min-h-9 min-w-0 cursor-pointer items-center gap-2.5 text-left"
            >
              {Icon && (
                <span
                  className={cn(
                    "flex size-8 shrink-0 items-center justify-center rounded-lg",
                    tone ? iconToneCls[tone] : "bg-primary-soft text-primary",
                  )}
                >
                  <Icon size={18} aria-hidden />
                </span>
              )}
              <span className="truncate text-lg font-semibold text-text">
                {title}
              </span>
              <motion.span animate={{ rotate: open ? 0 : -90 }}>
                <ChevronDown
                  size={18}
                  className="shrink-0 text-muted"
                  aria-hidden
                />
              </motion.span>
            </button>
          ) : (
            <h2 className="flex items-center gap-2.5 text-lg font-semibold text-text">
              {Icon && (
                <span
                  className={cn(
                    "flex size-8 shrink-0 items-center justify-center rounded-lg",
                    tone ? iconToneCls[tone] : "bg-primary-soft text-primary",
                  )}
                >
                  <Icon size={18} aria-hidden />
                </span>
              )}
              {title}
            </h2>
          )}
          {actions}
        </header>
      )}
      {collapsible ? (
        <AnimatePresence initial={false}>
          {open && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              {children}
            </motion.div>
          )}
        </AnimatePresence>
      ) : (
        children
      )}
    </motion.section>
  );
}
