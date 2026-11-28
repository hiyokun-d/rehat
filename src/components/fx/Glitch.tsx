"use client";
// RGB-split glitch on text, played briefly when `trigger` changes (and on hover if `hover`).
// Only for the brand mark and connection-state words. Never on clinical numbers or alerts:
// those must read cleanly the first time.
import { motion, useAnimationControls, useReducedMotion } from "motion/react";
import { useEffect } from "react";

const jitter = {
  x: [0, -3, 2, -1, 3, 0],
  clipPath: [
    "inset(0 0 0 0)",
    "inset(20% 0 55% 0)",
    "inset(60% 0 10% 0)",
    "inset(5% 0 80% 0)",
    "inset(40% 0 30% 0)",
    "inset(0 0 0 0)",
  ],
  opacity: [0, 0.9, 0.9, 0.9, 0.9, 0],
};

export function Glitch({
  children,
  trigger,
  hover = false,
  className,
}: {
  children: string;
  trigger?: unknown;
  hover?: boolean;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const a = useAnimationControls();
  const b = useAnimationControls();
  const play = () => {
    if (reduce) return;
    a.start({ ...jitter, transition: { duration: 0.38 } });
    b.start({
      ...jitter,
      x: jitter.x.map((v) => -v),
      transition: { duration: 0.38, delay: 0.03 },
    });
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: replay only when the trigger changes
  useEffect(() => {
    if (trigger !== undefined) play();
  }, [trigger]);
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: hover only replays a decoration
    <span
      className={`relative inline-block ${className ?? ""}`}
      onMouseEnter={hover ? play : undefined}
    >
      {children}
      <motion.span
        aria-hidden
        animate={a}
        initial={{ opacity: 0 }}
        className="pointer-events-none absolute inset-0 text-[#ff2bd6] mix-blend-multiply"
      >
        {children}
      </motion.span>
      <motion.span
        aria-hidden
        animate={b}
        initial={{ opacity: 0 }}
        className="pointer-events-none absolute inset-0 text-[#00c2ff] mix-blend-multiply"
      >
        {children}
      </motion.span>
    </span>
  );
}
