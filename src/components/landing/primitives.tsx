"use client";
// Small building blocks shared by every landing section, so spacing, type and reveal motion
// stay identical everywhere (change one place, the whole page follows).
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from "motion/react";
import { useRef } from "react";
import { cine } from "@/components/fx/springs";
import { cn } from "@/lib/cn";
import { Scramble } from "./fx/Scramble";
import { useRichMotion } from "./useCapability";

export function Eyebrow({
  children,
  tone = "light",
  n,
}: {
  children: React.ReactNode;
  tone?: "light" | "dark";
  n?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-3 font-mono text-xs uppercase tracking-[0.14em]",
        tone === "dark" ? "text-primary-on-ink/80" : "text-primary",
      )}
    >
      {n && (
        <span
          className={cn(
            "rounded-full border px-2 py-0.5 tabular-nums",
            tone === "dark" ? "border-white/20" : "border-primary/30",
          )}
        >
          {n}
        </span>
      )}
      <span>
        {typeof children === "string" ? <Scramble text={children} /> : children}
      </span>
    </div>
  );
}

/** Section heading: display face, tight leading, optional pencilled italic word. */
export function Heading({
  children,
  className,
  as: Tag = "h2",
}: {
  children: React.ReactNode;
  className?: string;
  as?: "h1" | "h2" | "h3";
}) {
  return (
    <Tag
      className={cn(
        "font-display font-semibold tracking-[-0.025em] text-balance",
        Tag === "h1"
          ? "text-[2.6rem] leading-[0.98] sm:text-6xl lg:text-[5.4rem]"
          : Tag === "h2"
            ? "text-3xl leading-[1.04] sm:text-5xl lg:text-[3.6rem]"
            : "text-xl leading-tight sm:text-2xl",
        className,
      )}
      style={{ fontVariationSettings: '"opsz" 96' }}
    >
      {children}
    </Tag>
  );
}

export function Em({ children }: { children: React.ReactNode }) {
  return (
    <span className="font-serif font-normal italic tracking-normal text-primary">
      {children}
    </span>
  );
}

/** Fades and lifts content in once, when it first enters the viewport. */
export function Reveal({
  children,
  delay = 0,
  className,
  y = 22,
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
  y?: number;
}) {
  const reduce = useReducedMotion();
  // The blur-in is desktop only: animating a filter on big cards is costly on phone GPUs.
  const rich = useRichMotion();
  return (
    <motion.div
      className={className}
      initial={
        reduce
          ? { opacity: 0 }
          : rich
            ? { opacity: 0, y, filter: "blur(6px)" }
            : { opacity: 0, y }
      }
      whileInView={
        rich ? { opacity: 1, y: 0, filter: "blur(0px)" } : { opacity: 1, y: 0 }
      }
      viewport={{ once: true, margin: "-12% 0px" }}
      transition={{ duration: 0.8, ease: cine, delay }}
    >
      {children}
    </motion.div>
  );
}

/**
 * Page section. On capable devices each section lives in 3D: it swings up from a tilted plane
 * as it enters (rotateX + depth), sits perfectly flat while you read, and tips back as it
 * leaves. Scroll-linked, not timed, so it never moves while the reader is still. Lite devices
 * and reduced motion get a flat section.
 */
export function Section({
  id,
  children,
  className,
}: {
  id?: string;
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLElement>(null);
  // Desktop only (see useRichMotion): phones get a flat section.
  const calm = !useRichMotion();
  const enter = useScroll({
    target: ref,
    offset: ["start end", "start 0.45"],
  }).scrollYProgress;
  const leave = useScroll({
    target: ref,
    offset: ["end 0.35", "end start"],
  }).scrollYProgress;
  const rotateX = useTransform(() => (1 - enter.get()) * 12 - leave.get() * 7);
  const y = useTransform(() => (1 - enter.get()) * 70 - leave.get() * 30);
  const z = useTransform(() => -(1 - enter.get()) * 120 - leave.get() * 80);
  const opacity = useTransform(
    () => Math.min(1, 0.25 + enter.get() * 0.75) * (1 - leave.get() * 0.5),
  );
  return (
    <section
      ref={ref}
      id={id}
      className={cn("relative scroll-mt-20 px-4 sm:px-6", className)}
    >
      <motion.div
        className="mx-auto w-full max-w-6xl"
        style={
          calm
            ? undefined
            : {
                rotateX,
                y,
                z,
                opacity,
                transformPerspective: 1400,
                transformOrigin: "50% 0%",
              }
        }
      >
        {children}
      </motion.div>
    </section>
  );
}

/** Hairline-bordered panel. Paper or ink. */
export function Panel({
  children,
  className,
  tone = "paper",
}: {
  children: React.ReactNode;
  className?: string;
  tone?: "paper" | "ink" | "white";
}) {
  return (
    <div
      data-tilt
      className={cn(
        "rounded-[1.4rem] border",
        tone === "ink"
          ? "border-ink-line bg-ink-2 text-on-ink"
          : tone === "white"
            ? "border-border bg-surface"
            : "border-border/80 bg-paper/90",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Monospace label + value pair used in readouts. */
export function Readout({
  label,
  value,
  unit,
  tone,
  className,
}: {
  label: string;
  value: React.ReactNode;
  unit?: string;
  tone?: "danger" | "ok" | "muted";
  className?: string;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <div className="font-mono text-[0.68rem] uppercase tracking-[0.12em] opacity-60">
        {label}
      </div>
      <div
        className={cn(
          "font-mono text-lg tabular-nums leading-tight",
          tone === "danger" && "text-danger",
          tone === "ok" && "text-success",
        )}
      >
        {value}
        {unit && <span className="ml-0.5 text-sm opacity-60">{unit}</span>}
      </div>
    </div>
  );
}

export function IllustrativeTag({ dark }: { dark?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 font-mono text-[0.65rem] uppercase tracking-[0.1em]",
        dark
          ? "bg-warning-on-ink/15 text-warning-on-ink"
          : "bg-warning-soft text-warning",
      )}
    >
      Contoh · bukan nilai klinis
    </span>
  );
}
