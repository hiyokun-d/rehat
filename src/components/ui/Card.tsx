"use client";
// Card: rises out of a blur once, keeps its size changes animated (layout), and has a strong
// title so the eye finds sections fast. `tone` adds a coloured edge + glow for status cards.
import type { LucideIcon } from "lucide-react";
import { motion } from "motion/react";
import { cine, SHADOW_LIFT, SHADOW_REST, soft } from "@/components/fx/springs";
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
      layout="size"
      initial={{
        opacity: 0,
        y: 26,
        scale: 0.97,
        filter: "blur(10px)",
        boxShadow: SHADOW_LIFT,
      }}
      animate={{
        opacity: 1,
        y: 0,
        scale: 1,
        filter: "blur(0px)",
        boxShadow: SHADOW_REST,
      }}
      whileHover={{ y: -2, boxShadow: SHADOW_LIFT }}
      transition={{
        ...soft,
        filter: { duration: 0.5, ease: cine },
        boxShadow: { duration: 0.6, ease: cine },
      }}
      className={cn(
        "rounded-(--radius-card) border border-border/60 bg-surface p-5",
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
