"use client";
// Page shell: animated backdrop, brand mark (morphing blob + glitch wordmark), content column.
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
} from "motion/react";
import { useState } from "react";
import { Glitch } from "@/components/fx/Glitch";
import { cine, morph, SHADOW_REST } from "@/components/fx/springs";
import { cn } from "@/lib/cn";

function Backdrop() {
  const reduce = useReducedMotion();
  const orb = (cls: string, x: number[], y: number[], d: number) => (
    <motion.div
      className={cn("absolute rounded-full blur-3xl", cls)}
      animate={reduce ? undefined : { x, y }}
      transition={{
        duration: d,
        repeat: Number.POSITIVE_INFINITY,
        repeatType: "mirror",
        ease: "easeInOut",
      }}
    />
  );
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      {orb(
        "-top-40 -left-32 size-[34rem] bg-primary/15",
        [0, 80, -20],
        [0, 40, 90],
        18,
      )}
      {orb(
        "top-1/3 -right-40 size-[30rem] bg-series-1/12",
        [0, -60, 20],
        [0, 60, -30],
        22,
      )}
      {orb(
        "-bottom-48 left-1/3 size-[28rem] bg-series-3/12",
        [0, 50, -40],
        [0, -40, 10],
        20,
      )}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,var(--color-border)_1px,transparent_0)] [background-size:22px_22px] opacity-40" />
    </div>
  );
}

export function BrandMark({ size = 40 }: { size?: number }) {
  const reduce = useReducedMotion();
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      <title>Rehat</title>
      <defs>
        <linearGradient id="brand-g" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="var(--color-primary)" />
          <stop offset="1" stopColor="var(--color-series-1)" />
        </linearGradient>
      </defs>
      <motion.path
        fill="url(#brand-g)"
        initial={{
          d: "M50,6 C76,6 94,24 94,50 C94,76 76,94 50,94 C24,94 6,76 6,50 C6,24 24,6 50,6 Z",
        }}
        animate={
          reduce
            ? undefined
            : {
                d: [
                  "M50,6 C76,6 94,24 94,50 C94,76 76,94 50,94 C24,94 6,76 6,50 C6,24 24,6 50,6 Z",
                  "M54,6 C80,10 96,28 92,54 C88,80 70,96 46,92 C20,88 4,70 8,46 C12,22 28,2 54,6 Z",
                  "M50,6 C76,6 94,24 94,50 C94,76 76,94 50,94 C24,94 6,76 6,50 C6,24 24,6 50,6 Z",
                ],
              }
        }
        transition={{
          duration: 6,
          repeat: Number.POSITIVE_INFINITY,
          ease: "easeInOut",
        }}
      />
      <path
        d="M24 52 L38 52 L45 36 L55 66 L62 52 L76 52"
        fill="none"
        stroke="white"
        strokeWidth="7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Page shell. The header is a full bar at the top; once you scroll it morphs into just the
 * brand mark floating in the corner (a watermark), and opens again on hover, tap or focus,
 * or when you scroll back up.
 */
export function Screen({
  title,
  subtitle,
  right,
  narrow,
  wide,
  children,
}: {
  /** Full-width for dense desktop tables (nurse dashboard on a laptop). */
  wide?: boolean;
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  narrow?: boolean;
  children: React.ReactNode;
}) {
  const { scrollY } = useScroll();
  const [scrolled, setScrolled] = useState(false);
  const [peek, setPeek] = useState(false);
  useMotionValueEvent(scrollY, "change", (y) => {
    const prev = scrollY.getPrevious() ?? 0;
    // Collapse after 80 px going down; expand again near the top.
    if (y > 80 && y > prev) setScrolled(true);
    else if (y < 40) setScrolled(false);
  });
  const compact = scrolled && !peek;
  return (
    <div
      className={cn(
        "relative mx-auto w-full flex-1 px-4 py-5 sm:px-6",
        narrow ? "max-w-md text-lg" : wide ? "max-w-[1600px]" : "max-w-6xl",
      )}
    >
      <Backdrop />
      {/* keeps the page from jumping when the header leaves the flow */}
      <div className="mb-6 h-[68px]" aria-hidden />
      <motion.header
        layout
        transition={morph}
        onHoverStart={() => setPeek(true)}
        onHoverEnd={() => setPeek(false)}
        onFocusCapture={() => setPeek(true)}
        onBlurCapture={() => setPeek(false)}
        onClick={() => compact && setPeek(true)}
        style={{ borderRadius: compact ? 999 : 18 }}
        animate={{
          boxShadow: compact
            ? "0 0 0 4px rgba(15,118,110,0.10), 0 24px 50px -14px rgba(15,118,110,0.55)"
            : SHADOW_REST,
        }}
        className={cn(
          "fixed top-3 z-40 flex items-center gap-3 border border-border/60 bg-surface/80 backdrop-blur-xl",
          compact
            ? "left-3 p-1.5"
            : cn(
                "inset-x-3 mx-auto justify-between px-4 py-3",
                narrow
                  ? "max-w-[calc(28rem-0.5rem)]"
                  : wide
                    ? "max-w-[calc(1600px-2.5rem)]"
                    : "max-w-[calc(72rem-2.5rem)]",
              ),
        )}
      >
        <motion.div
          layout="position"
          className="flex min-w-0 items-center gap-3"
        >
          <motion.span
            layout
            whileHover={{ rotate: -8, scale: 1.08 }}
            whileTap={{ scale: 0.9 }}
            className="flex"
          >
            <BrandMark size={compact ? 36 : 40} />
          </motion.span>
          <AnimatePresence initial={false}>
            {!compact && (
              <motion.div
                key="t"
                className="min-w-0"
                // Title streaks into the logo: stretch + heavy blur while it moves.
                initial={{
                  opacity: 0,
                  x: -30,
                  scaleX: 1.25,
                  filter: "blur(12px)",
                }}
                animate={{ opacity: 1, x: 0, scaleX: 1, filter: "blur(0px)" }}
                exit={{
                  opacity: 0,
                  x: -30,
                  scaleX: 1.25,
                  filter: "blur(12px)",
                }}
                transition={{ duration: 0.4, ease: cine }}
                style={{ originX: 0 }}
              >
                <h1 className="text-2xl leading-tight font-bold tracking-tight">
                  <Glitch hover trigger={title}>
                    {title}
                  </Glitch>
                </h1>
                {subtitle && (
                  <p className="hidden truncate text-sm text-muted sm:block">
                    {subtitle}
                  </p>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
        <AnimatePresence initial={false}>
          {!compact && right && (
            <motion.div
              key="r"
              layout="position"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="flex flex-wrap items-center gap-2"
            >
              {right}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.header>
      <div className="space-y-5">{children}</div>
    </div>
  );
}
