"use client";
// The button IS the status. It morphs instead of swapping:
//   idle -> loading : the label slides out, "Memproses" + a ring slides in, the shape narrows
//                     into a pill (layout animation), so the width change is visible, not a jump
//   loading -> done : turns green, a check draws itself, particles burst, then back to idle
//   loading -> error: turns red and shakes once, the label says "Gagal" and returns
// Use `loading` for a simple busy state, or `status` + useAction() for the full cycle.
import type { LucideIcon } from "lucide-react";
import {
  AnimatePresence,
  type HTMLMotionProps,
  motion,
  useReducedMotion,
} from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Burst } from "@/components/fx/Burst";
import { cine, glow, morph } from "@/components/fx/springs";
import { cn } from "@/lib/cn";

const variants = {
  primary: "bg-primary text-primary-fg hover:bg-primary-hover",
  secondary:
    "bg-surface text-text border-2 border-border-control hover:border-primary/60 hover:bg-surface-2",
  danger: "bg-danger text-danger-fg hover:bg-danger-hover",
  ghost: "text-text hover:bg-surface-2",
};

// xl = patient-facing: at least 56 px tall and full width.
const sizes = {
  sm: "h-9 px-3 text-sm gap-1.5",
  md: "h-11 px-4 text-base gap-2",
  xl: "min-h-16 w-full px-6 text-xl gap-3",
};

export type ActionStatus = "idle" | "loading" | "success" | "error";

export interface ButtonProps
  extends Omit<HTMLMotionProps<"button">, "children"> {
  variant?: keyof typeof variants;
  size?: keyof typeof sizes;
  icon?: LucideIcon;
  loading?: boolean;
  status?: ActionStatus;
  loadingLabel?: string;
  successLabel?: string;
  errorLabel?: string;
  /** Keep size/position steady (no pill morph, tap shrink, or Burst particles). Use on /phone. */
  stable?: boolean;
  children?: React.ReactNode;
}

/** Runs an async action and drives a Button's status through the whole cycle. */
export function useAction() {
  const [status, setStatus] = useState<ActionStatus>("idle");
  const t = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(t.current), []);
  const run = useCallback(async <R,>(fn: () => Promise<R>) => {
    clearTimeout(t.current);
    setStatus("loading");
    try {
      const r = await fn();
      setStatus("success");
      t.current = setTimeout(() => setStatus("idle"), 1400);
      return r;
    } catch (e) {
      setStatus("error");
      t.current = setTimeout(() => setStatus("idle"), 1800);
      throw e;
    }
  }, []);
  return { status, run, busy: status === "loading" };
}

function Ring({ size }: { size: number }) {
  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      animate={{ rotate: 360 }}
      transition={{
        duration: 0.9,
        repeat: Number.POSITIVE_INFINITY,
        ease: "linear",
      }}
    >
      <circle
        cx="12"
        cy="12"
        r="9"
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.25"
        strokeWidth="3"
      />
      <motion.circle
        cx="12"
        cy="12"
        r="9"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        animate={{ pathLength: [0.15, 0.6, 0.15] }}
        transition={{ duration: 1.2, repeat: Number.POSITIVE_INFINITY }}
      />
    </motion.svg>
  );
}

function Check({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <title>Berhasil</title>
      <motion.path
        d="M5 12.5 L10 17.5 L19 7"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.35, ease: "easeOut" }}
      />
    </svg>
  );
}

export function Button({
  variant = "primary",
  size = "md",
  icon: Icon,
  loading,
  status: statusProp,
  loadingLabel = "Memproses",
  successLabel = "Berhasil",
  errorLabel = "Gagal",
  stable = false,
  disabled,
  className,
  children,
  type = "button",
  ...rest
}: ButtonProps) {
  const reduce = useReducedMotion();
  const status: ActionStatus = statusProp ?? (loading ? "loading" : "idle");
  const iconSize = size === "xl" ? 28 : size === "sm" ? 16 : 20;
  const busy = status === "loading";
  const label =
    status === "loading"
      ? loadingLabel
      : status === "success"
        ? successLabel
        : status === "error"
          ? errorLabel
          : null;
  return (
    <motion.button
      type={type}
      // Size only: the pill narrows while busy unless `stable` is set (patient-facing controls
      // stay steady for tremor/spasticity). Position is never animated.
      layout={stable ? false : "size"}
      transition={
        stable
          ? { duration: 0.15 }
          : {
              ...morph,
              boxShadow:
                status === "loading"
                  ? { duration: 1.4, repeat: Number.POSITIVE_INFINITY }
                  : { duration: 0.5, ease: cine },
            }
      }
      whileHover={stable || disabled || busy ? undefined : { y: -1 }}
      whileTap={stable || disabled || busy ? undefined : { scale: 0.95 }}
      animate={{
        x: status === "error" && !reduce && !stable ? [0, -10, 8, -6, 3, 0] : 0,
        // Glow follows the state: breathing teal while busy, green on done, red on error.
        boxShadow: stable
          ? "0 0 0 0 rgba(0,0,0,0)"
          : status === "loading"
            ? [
                glow("15,118,110"),
                "0 0 0 12px rgba(15,118,110,0.04), 0 26px 50px -16px rgba(15,118,110,0.7)",
                glow("15,118,110"),
              ]
            : status === "success"
              ? glow("6,118,71")
              : status === "error"
                ? glow("180,35,24")
                : "0 0 0 0 rgba(0,0,0,0)",
      }}
      disabled={disabled || busy}
      aria-busy={busy}
      style={{ borderRadius: !stable && busy ? 999 : 12 }}
      className={cn(
        "relative inline-flex cursor-pointer items-center justify-center overflow-visible font-semibold transition-colors duration-300",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
        "disabled:cursor-not-allowed",
        disabled && !busy && "opacity-45 saturate-50",
        variants[variant],
        status === "success" && "!bg-success !text-success-fg !border-success",
        status === "error" && "!bg-danger !text-danger-fg !border-danger",
        sizes[size],
        className,
      )}
      {...rest}
    >
      {!stable && <Burst fire={status === "success" ? "ok" : null} />}
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={status}
          layout={stable ? false : "position"}
          className="inline-flex items-center gap-[inherit]"
          // Short slide + light blur while the label changes (skipped when stable).
          initial={
            stable ? { opacity: 0 } : { opacity: 0, y: 10, filter: "blur(3px)" }
          }
          animate={
            stable
              ? { opacity: 1 }
              : {
                  opacity: 1,
                  y: 0,
                  filter: "blur(0px)",
                  transitionEnd: { filter: "none" },
                }
          }
          exit={
            stable
              ? { opacity: 0 }
              : { opacity: 0, y: -10, filter: "blur(3px)" }
          }
          transition={
            stable ? { duration: 0.12 } : { duration: 0.22, ease: cine }
          }
        >
          {status === "loading" ? (
            <Ring size={iconSize} />
          ) : status === "success" ? (
            <Check size={iconSize} />
          ) : (
            Icon && <Icon size={iconSize} aria-hidden />
          )}
          {label ?? children}
        </motion.span>
      </AnimatePresence>
    </motion.button>
  );
}
