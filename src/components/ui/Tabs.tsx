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
  /** Shorter label below xl (with `fill`), so equal-width tabs never cut a word. */
  short?: string;
  /** Optional pill badge shown beside the label (e.g. Kiri / Kanan on exercise items). */
  badge?: string;
}

export function Tabs<T extends string>({
  items,
  value,
  onChange,
  stack,
  fill,
}: {
  items: TabItem<T>[];
  value: T;
  onChange: (v: T) => void;
  stack?: boolean;
  /**
   * Equal-width tabs across the full row, never a sideways scroll: on phones the icon sits above
   * a short label, from sm up they sit side by side. Use for 4-7 tabs.
   */
  fill?: boolean;
}) {
  const id = useId();
  // Only crowded rows (4+ tabs) shrink to icon-over-small-label on phones. With 2-3 tabs there is
  // room for a normal label, and the tiny 11px text looked broken (e.g. "Mobile | IoT").
  const dense = fill && items.length > 3;
  const [hover, setHover] = useState<T | null>(null);
  return (
    <div
      role="tablist"
      onMouseLeave={() => setHover(null)}
      className={cn(
        "gap-1 rounded-2xl border border-border/60 bg-surface-2",
        fill ? "p-1" : "p-1.5",
        stack
          ? "flex flex-col"
          : fill
            ? "grid auto-cols-fr grid-flow-col"
            : "flex max-w-full overflow-x-auto sm:inline-flex",
      )}
    >
      {items.map(({ id: t, label, icon: Icon, count, short, badge }) => {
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
              "relative flex cursor-pointer items-center gap-2 rounded-xl px-3.5 text-base font-semibold transition-colors",
              stack
                ? "min-h-11 py-1.5 text-left"
                : dense
                  ? "min-h-14 justify-center px-0.5 sm:h-11 sm:min-h-0 sm:px-3"
                  : fill
                    ? "h-12 justify-center px-3"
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
            <span
              className={cn(
                "relative flex items-center gap-2",
                dense &&
                  "min-w-0 flex-col gap-0.5 text-[11px] tracking-tight sm:flex-row sm:gap-2 sm:text-base sm:tracking-normal",
              )}
            >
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
              {fill && short ? (
                <>
                  <span className="max-w-full truncate xl:hidden">{short}</span>
                  <span className="hidden truncate xl:inline">{label}</span>
                </>
              ) : fill ? (
                <span className="min-w-0 max-w-full truncate">{label}</span>
              ) : (
                label
              )}
              {badge && (
                <span
                  className={cn(
                    "shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold",
                    on
                      ? "bg-primary-fg/20 text-primary-fg"
                      : "border border-border/70 bg-surface text-muted",
                  )}
                >
                  {badge}
                </span>
              )}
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
