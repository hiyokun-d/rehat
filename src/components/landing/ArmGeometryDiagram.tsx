"use client";
// Biomechanics SVG illustration for the two phone-only arm exercises (shoulder flexion and
// elbow flexion on a table). Mirrors the real tilt geometry in src/lib/rehab/angle.ts.
import { motion, useReducedMotion } from "motion/react";

const rad = (d: number) => (d * Math.PI) / 180;

export function ArmGeometryDiagram({
  exercise,
  angleDeg,
  limitDeg,
  compact = false,
}: {
  exercise: "shoulder-flexion" | "elbow-flexion";
  angleDeg: number;
  limitDeg: number;
  compact?: boolean;
}) {
  const reduce = useReducedMotion();
  const over = angleDeg > limitDeg;
  const transition = reduce
    ? { duration: 0 }
    : { type: "spring" as const, stiffness: 130, damping: 18 };

  if (exercise === "shoulder-flexion") {
    const cx = 64;
    const cy = 74;
    const pt = (a: number, r: number) => ({
      x: cx + r * Math.sin(rad(a)),
      y: cy + r * Math.cos(rad(a)),
    });
    const startPt = pt(0, 56);
    const limitPt = pt(limitDeg, 56);
    const armPt = pt(angleDeg, 50);
    const phonePt = pt(angleDeg, 30);

    return (
      <svg
        viewBox="0 0 148 144"
        className={compact ? "w-28 shrink-0" : "w-44 shrink-0"}
        role="img"
        aria-label={`Ilustrasi fleksi bahu: sudut ${angleDeg} derajat, batas contoh ${limitDeg} derajat`}
      >
        <path
          d={`M${cx},${cy} L${startPt.x},${startPt.y} A56,56 0 0,0 ${limitPt.x},${limitPt.y} Z`}
          fill="var(--color-success-soft)"
        />
        <line
          x1={cx}
          y1={cy}
          x2={limitPt.x}
          y2={limitPt.y}
          stroke="var(--color-danger)"
          strokeWidth="2"
          strokeDasharray="4 3"
        />
        <circle cx={cx} cy="42" r="10" fill="var(--color-border)" />
        <rect
          x="56"
          y="54"
          width="16"
          height="52"
          rx="6"
          fill="var(--color-border)"
        />
        <motion.line
          x1={cx}
          y1={cy}
          initial={false}
          animate={{ x2: armPt.x, y2: armPt.y }}
          transition={transition}
          stroke={over ? "var(--color-danger)" : "var(--color-primary)"}
          strokeWidth="8"
          strokeLinecap="round"
        />
        <motion.rect
          width="9"
          height="14"
          rx="2.5"
          initial={false}
          animate={{ x: phonePt.x - 4.5, y: phonePt.y - 7 }}
          transition={transition}
          fill="var(--color-text)"
          stroke="var(--color-surface)"
          strokeWidth="1.5"
        />
      </svg>
    );
  }

  // Elbow flexion: upper arm resting horizontally on table; forearm pivots up from 0° (flat)
  const elbowX = 76;
  const elbowY = 98;
  const forearmPt = (a: number, r: number) => ({
    x: elbowX + r * Math.cos(rad(a)),
    y: elbowY - r * Math.sin(rad(a)),
  });
  const startPt = forearmPt(0, 52);
  const limitPt = forearmPt(limitDeg, 52);
  const armPt = forearmPt(angleDeg, 48);
  const phonePt = forearmPt(angleDeg, 28);

  return (
    <svg
      viewBox="0 0 148 144"
      className={compact ? "w-28 shrink-0" : "w-44 shrink-0"}
      role="img"
      aria-label={`Ilustrasi fleksi siku di meja: sudut ${angleDeg} derajat, batas contoh ${limitDeg} derajat`}
    >
      <path
        d={`M${elbowX},${elbowY} L${startPt.x},${startPt.y} A52,52 0 0,0 ${limitPt.x},${limitPt.y} Z`}
        fill="var(--color-success-soft)"
      />
      <line
        x1={elbowX}
        y1={elbowY}
        x2={limitPt.x}
        y2={limitPt.y}
        stroke="var(--color-danger)"
        strokeWidth="2"
        strokeDasharray="4 3"
      />
      {/* Table surface */}
      <rect
        x="14"
        y="104"
        width="120"
        height="8"
        rx="3"
        fill="var(--color-border)"
      />
      {/* Upper arm resting on table */}
      <line
        x1="28"
        y1={elbowY}
        x2={elbowX}
        y2={elbowY}
        stroke="var(--color-muted)"
        strokeOpacity="0.45"
        strokeWidth="9"
        strokeLinecap="round"
      />
      {/* Forearm + phone */}
      <motion.line
        x1={elbowX}
        y1={elbowY}
        initial={false}
        animate={{ x2: armPt.x, y2: armPt.y }}
        transition={transition}
        stroke={over ? "var(--color-danger)" : "var(--color-primary)"}
        strokeWidth="8"
        strokeLinecap="round"
      />
      <motion.rect
        width="12"
        height="8"
        rx="2"
        initial={false}
        animate={{ x: phonePt.x - 6, y: phonePt.y - 4 }}
        transition={transition}
        fill="var(--color-text)"
        stroke="var(--color-surface)"
        strokeWidth="1.5"
      />
    </svg>
  );
}
