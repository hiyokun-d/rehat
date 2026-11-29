"use client";
// Status = icon + text + color, never color alone (color-blind users, bright sunlight).
import {
  Circle,
  CircleCheck,
  CirclePause,
  LoaderCircle,
  type LucideIcon,
  OctagonAlert,
} from "lucide-react";
import { motion } from "motion/react";
import { cn } from "@/lib/cn";

const tones: Record<string, { cls: string; icon: LucideIcon; spin?: boolean }> =
  {
    ok: { cls: "bg-success-soft text-success", icon: CircleCheck },
    busy: {
      cls: "bg-primary-soft text-primary-hover",
      icon: LoaderCircle,
      spin: true,
    },
    warn: { cls: "bg-warning-soft text-warning", icon: CirclePause },
    danger: { cls: "bg-danger-soft text-danger", icon: OctagonAlert },
    idle: { cls: "bg-surface-2 text-muted", icon: Circle },
  };

const dockTones: Record<StatusTone, string> = {
  ok: "bg-[#0b1412]/95 text-success ring-1 ring-success/40",
  busy: "bg-[#0b1412]/95 text-primary ring-1 ring-primary/40",
  warn: "bg-[#0b1412]/95 text-warning ring-1 ring-warning/50",
  danger: "bg-[#0b1412]/95 text-danger ring-1 ring-danger/50",
  idle: "bg-[#0b1412]/95 text-muted ring-1 ring-border",
};

export type StatusTone = "ok" | "busy" | "warn" | "danger" | "idle";

export function StatusPill({
  tone,
  label,
  icon,
  dock = false,
}: {
  tone: StatusTone;
  label: string;
  icon?: LucideIcon;
  dock?: boolean;
}) {
  const t = tones[tone];
  const Icon = icon ?? t.icon;
  return (
    <motion.span
      key={`${tone}-${label}`}
      initial={{ opacity: 0.4 }}
      animate={{ opacity: 1 }}
      title={label}
      aria-label={label}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-xs font-medium",
        dock ? dockTones[tone] : t.cls,
      )}
    >
      <Icon
        size={14}
        aria-hidden
        className={t.spin && !icon ? "animate-spin" : undefined}
      />
      <span className={cn(!dock && "hidden sm:inline")}>{label}</span>
    </motion.span>
  );
}
