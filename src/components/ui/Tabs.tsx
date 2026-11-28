"use client";
// Tabs: the active pill slides (shared layout), a ghost pill follows the pointer, the icon pops
// on select. Pair with <SwitchView> for the content so the whole change reads as one motion.
import type { LucideIcon } from "lucide-react";
import { motion } from "motion/react";
import { useId, useState } from "react";
import { spring } from "@/components/fx/springs";
import { cn } from "@/lib/cn";

export interface TabItem<T extends string> {
  id: T;
  label: string;
  icon?: LucideIcon;
  /** Small count bubble (e.g. pending alerts). */
  count?: number;
}

export function Tabs<T extends string>({
  items,
  value,
  onChange,
  stack,
}: {
  items: TabItem<T>[];
  value: T;
  onChange: (v: T) => void;
  stack?: boolean;
}) {
  const id = useId();
  const [hover, setHover] = useState<T | null>(null);
  return (
    <div
      role="tablist"
      onMouseLeave={() => setHover(null)}
      className={cn(
        "gap-1 rounded-2xl border border-border/60 bg-surface-2 p-1.5",
        stack
          ? "flex flex-col"
          : "flex max-w-full overflow-x-auto sm:inline-flex",
      )}
    >
      {items.map(({ id: t, label, icon: Icon, count }) => {
        const on = value === t;
        return (
          <motion.button
            key={t}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(t)}
            onMouseEnter={() => setHover(t)}
            whileTap={{ scale: 0.94 }}
            className={cn(
              "relative flex items-center gap-2 rounded-xl px-3.5 text-base font-semibold transition-colors",
              stack
                ? "min-h-11 py-1.5 text-left"
                : "h-11 shrink-0 whitespace-nowrap",
              on ? "text-primary-fg" : "text-muted hover:text-text",
            )}
          >
            {hover === t && !on && (
              <motion.span
                layoutId={`${id}-hover`}
                transition={spring}
                className="absolute inset-0 rounded-xl bg-surface/70"
              />
            )}
            {on && (
              <motion.span
                layoutId={`${id}-on`}
                transition={spring}
                className="absolute inset-0 rounded-xl bg-primary shadow-[0_6px_16px_-6px_var(--color-primary)]"
              />
            )}
            <span className="relative flex items-center gap-2">
              {Icon && (
                <motion.span
                  animate={
                    on
                      ? { scale: [1, 1.35, 1], rotate: [0, -10, 0] }
                      : { scale: 1 }
                  }
                  transition={{ duration: 0.35 }}
                  className="flex"
                >
                  <Icon size={18} aria-hidden />
                </motion.span>
              )}
              {label}
              {!!count && (
                <motion.span
                  key={count}
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  className={cn(
                    "min-w-5 rounded-full px-1.5 text-xs leading-5",
                    on ? "bg-white/25" : "bg-danger text-danger-fg",
                  )}
                >
                  {count}
                </motion.span>
              )}
            </span>
          </motion.button>
        );
      })}
    </div>
  );
}
