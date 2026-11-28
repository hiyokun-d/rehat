"use client";
// Card: fades up once when it first appears, then stays still. No layout animation (it scaled the
// text while content changed) and no hover lift (a whole table card moving under the mouse is
// distracting). Filter/shadow are not animated, so nothing is left behind on the element that
// could trap fixed-position children. `tone` adds a coloured edge for status cards.
import type { LucideIcon } from "lucide-react";
import { motion } from "motion/react";
import { cine } from "@/components/fx/springs";
import { cn } from "@/lib/cn";

const toneCls = {
  danger:
    "ring-2 ring-danger/60 shadow-[0_10px_30px_-12px_var(--color-danger)]",
  warning: "ring-2 ring-warning/50",
  success: "ring-2 ring-success/40",
  primary: "ring-2 ring-primary/40",
};

export interface CardProps {
  title?: string;
  icon?: LucideIcon;
  actions?: React.ReactNode;
  className?: string;
  tone?: keyof typeof toneCls;
  children: React.ReactNode;
}

export function Card({
  title,
  icon: Icon,
  actions,
  className,
  tone,
  children,
}: CardProps) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: cine }}
      className={cn(
        "rounded-(--radius-card) border border-border/60 bg-surface p-5 shadow-(--shadow-card)",
        tone && toneCls[tone],
        className,
      )}
    >
      {(title || actions) && (
        <header className="mb-4 flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2.5 text-lg font-semibold text-text">
            {Icon && (
              <span className="flex size-8 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <Icon size={18} aria-hidden />
              </span>
            )}
            {title}
          </h2>
          {actions}
        </header>
      )}
      {children}
    </motion.section>
  );
}
