"use client";
// The app's main navigation, in the style of Apple's iOS tab bar (team request 29 Nov 2026):
// - Phone: a floating glass capsule at the bottom (thumb reach). The current tab is shown by tint
//   colour and a soft capsule behind it, not a heavy filled block. An optional round button sits
//   beside the capsule (like iOS 26's separate search button); we use it for SOS so an emergency
//   call is ONE tap from any tab, never "go to a tab first".
// - Laptop (md+): a centred segmented control under the header that sticks while scrolling; the
//   selected segment is a raised chip, like UISegmentedControl.
// `placement="bottom"` forces the bottom bar on every width (the patient app is a phone app).
//
// Glass = backdrop blur. Lite mode (weak devices) swaps it for a solid surface in globals.css
// (.glass-bar), because blur is the most expensive thing on a cheap phone's GPU.
import type { LucideIcon } from "lucide-react";
import { motion } from "motion/react";
import { useId } from "react";
import { spring } from "@/components/fx/springs";
import { cn } from "@/lib/cn";

export interface NavItem<T extends string> {
  id: T;
  label: string;
  icon: LucideIcon;
  /** Small red count (e.g. patients waiting for help). */
  count?: number;
}

export function AppNav<T extends string>({
  items,
  value,
  onChange,
  label,
  placement = "auto",
  narrow,
  action,
}: {
  items: NavItem<T>[];
  value: T;
  onChange: (v: T) => void;
  /** Accessible name, e.g. "Menu dashboard". */
  label: string;
  placement?: "auto" | "bottom";
  /** Bottom bar as wide as a narrow (phone) page. */
  narrow?: boolean;
  /** Round button beside the bottom capsule (SOS). Phones only. */
  action?: React.ReactNode;
}) {
  const id = useId();
  const pick = (t: T) => {
    if (t !== value) {
      onChange(t);
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  };
  return (
    <>
      {placement === "auto" && (
        <nav
          aria-label={label}
          className="pointer-events-none sticky top-3 z-30 hidden justify-center md:flex"
        >
          <div className="glass-bar pointer-events-auto flex gap-0.5 rounded-full border border-border/50 bg-surface-2/70 p-1 shadow-(--shadow-card) backdrop-blur-xl backdrop-saturate-150">
            {items.map(({ id: t, label: l, icon: Icon, count }) => {
              const on = value === t;
              return (
                <button
                  key={t}
                  type="button"
                  aria-current={on ? "page" : undefined}
                  onClick={() => pick(t)}
                  className={cn(
                    "relative flex h-9 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors",
                    on ? "text-text" : "text-muted hover:text-text",
                  )}
                >
                  {on && (
                    <motion.span
                      layoutId={`${id}-top`}
                      transition={spring}
                      className="absolute inset-0 rounded-full bg-surface shadow-[0_1px_2px_rgba(0,0,0,0.12),0_3px_10px_-2px_rgba(0,0,0,0.18)]"
                    />
                  )}
                  <span className="relative flex items-center gap-2">
                    <Icon
                      size={16}
                      aria-hidden
                      className={on ? "text-primary" : undefined}
                    />
                    {l}
                    <Count n={count} />
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      <nav
        aria-label={label}
        className={cn(
          "pointer-events-none fixed inset-x-0 bottom-0 z-40 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))]",
          placement === "auto" && "md:hidden",
        )}
      >
        <div
          className={cn(
            "mx-auto flex items-center gap-2.5",
            narrow ? "max-w-md" : "max-w-xl",
          )}
        >
          <div className="glass-bar pointer-events-auto grid flex-1 auto-cols-fr grid-flow-col rounded-full border border-white/10 bg-surface/75 p-1 shadow-[0_10px_30px_-8px_rgba(0,0,0,0.45)] backdrop-blur-2xl backdrop-saturate-150">
            {items.map(({ id: t, label: l, icon: Icon, count }) => {
              const on = value === t;
              return (
                <button
                  key={t}
                  type="button"
                  aria-current={on ? "page" : undefined}
                  onClick={() => pick(t)}
                  className={cn(
                    "relative flex h-14 flex-col items-center justify-center gap-0.5 rounded-full px-1 text-[11px] font-medium transition-colors",
                    on ? "text-primary" : "text-muted active:text-text",
                  )}
                >
                  {on && (
                    <motion.span
                      layoutId={`${id}-bottom`}
                      transition={spring}
                      className="absolute inset-0 rounded-full bg-primary/12"
                    />
                  )}
                  <span className="relative">
                    <Icon size={23} strokeWidth={on ? 2.4 : 1.9} aria-hidden />
                    <span className="absolute -top-1.5 -right-3">
                      <Count n={count} />
                    </span>
                  </span>
                  <span className="relative max-w-full truncate">{l}</span>
                </button>
              );
            })}
          </div>
          {action && <div className="pointer-events-auto">{action}</div>}
        </div>
      </nav>
    </>
  );
}

/** Room at the end of the page so the bottom bar never covers the last card. */
export function NavSpacer({ bottomOnly = true }: { bottomOnly?: boolean }) {
  return <div aria-hidden className={cn("h-24", bottomOnly && "md:hidden")} />;
}

function Count({ n }: { n?: number }) {
  if (!n) return null;
  return (
    <span className="min-w-[18px] rounded-full bg-danger px-1 text-center text-[10px] leading-[18px] font-bold text-danger-fg tabular-nums">
      {n}
    </span>
  );
}
