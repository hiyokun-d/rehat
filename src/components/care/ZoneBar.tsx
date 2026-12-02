"use client";
// A number made visual for people who don't read degrees: a track that is green up to the "near"
// line, amber up to the therapist's limit, red past it, and a marker where the value is now.
// The limit always sits at the same spot (80% of the track) so "how close to the limit" reads the
// same for every exercise and every patient. Transforms only (cheap on low-end phones).
import { motion } from "motion/react";
import { zoneOf } from "@/lib/care/explain";
import { cn } from "@/lib/cn";
import { NEAR_FRACTION } from "@/lib/live/condition";

/** Where the limit sits on the track; the last 20% is the "over" area. */
const LIMIT_AT = 0.8;

export function ZoneBar({
  value,
  limit,
  unit = "°",
  label,
  className,
}: {
  value: number | null | undefined;
  limit: number | null | undefined;
  unit?: string;
  label?: string;
  className?: string;
}) {
  const z = zoneOf(value, limit);
  const pos =
    value == null || !limit
      ? 0
      : Math.max(0, Math.min(1, (value / limit) * LIMIT_AT));
  const near = NEAR_FRACTION * LIMIT_AT;
  return (
    <div className={cn("w-full", className)}>
      {label && (
        <div className="mb-1 flex items-baseline justify-between text-sm">
          <span className="font-medium">{label}</span>
          <span
            className={cn(
              "font-semibold tabular-nums",
              z === "over" && "text-danger",
              z === "near" && "text-warning",
            )}
          >
            {value == null ? "–" : `${Math.round(value)}${unit}`}
          </span>
        </div>
      )}
      <div
        className="relative h-4 w-full overflow-hidden rounded-full bg-surface-2"
        role="img"
        aria-label={`${value == null ? "belum ada" : Math.round(value)}${unit} dari batas ${limit ?? "–"}${unit}`}
      >
        <div
          className="absolute inset-y-0 left-0 bg-success/35"
          style={{ width: `${near * 100}%` }}
        />
        <div
          className="absolute inset-y-0 bg-warning/40"
          style={{
            left: `${near * 100}%`,
            width: `${(LIMIT_AT - near) * 100}%`,
          }}
        />
        <div
          className="absolute inset-y-0 right-0 bg-danger/35"
          style={{ width: `${(1 - LIMIT_AT) * 100}%` }}
        />
        {/* The marker: a dot that slides with transform, never width/left animation. */}
        <div
          className="absolute inset-0"
          style={{ containerType: "inline-size" } as React.CSSProperties}
        >
          <motion.div
            className="absolute top-1/2 left-0 size-5 -translate-y-1/2 rounded-full border-[3px] border-surface bg-text shadow"
            initial={false}
            animate={{ x: `calc(${pos} * (100cqw - 1.25rem))` }}
            transition={{ type: "tween", duration: 0.3 }}
          />
        </div>
      </div>
      <div className="relative mt-1 h-4 text-[11px] leading-4 text-muted">
        <span className="absolute left-0">0</span>
        <span
          className="absolute -translate-x-1/2 whitespace-nowrap font-semibold text-danger"
          style={{ left: `${LIMIT_AT * 100}%` }}
        >
          batas {limit == null ? "–" : `${Math.round(limit)}${unit}`}
        </span>
      </div>
    </div>
  );
}
