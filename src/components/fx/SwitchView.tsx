"use client";
// Tab content that slides in from the side the new tab is on.
//
// Why it looked glitchy before: mode="wait" removed the old tab first, so for a moment the box
// had no content, the page got shorter and everything below jumped up and back. Now the box keeps
// its last height until the new tab is in (then eases to the new height), and the cross-slide is
// short and light (no skew, small blur that is removed afterwards).
//
// Apple-style pass (team, 1 Dec 2026: "motion blur, move it, stretch it"): the new view slides in
// on a spring from the side of the tab you picked, blurred and stretched along the direction of
// travel (like a fast-moving object), then settles sharp at 1:1. The old view leaves the other
// way, quicker. Lite / reduced motion: a plain fade, no blur (blur is the costly part on weak
// phones), no movement.
import { AnimatePresence, motion, useReducedMotionConfig } from "motion/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { cine } from "./springs";

export function SwitchView<T extends string>({
  value,
  order,
  children,
  className,
}: {
  value: T;
  order: readonly T[];
  children: React.ReactNode;
  /** Gap between several children (the wrapper is one box to its parent). */
  className?: string;
}) {
  const reduce = useReducedMotionConfig();
  const prev = useRef(value);
  const dir = order.indexOf(value) >= order.indexOf(prev.current) ? 1 : -1;
  const box = useRef<HTMLDivElement>(null);
  const lastH = useRef(0);
  const [hold, setHold] = useState<number | null>(null);

  // Track the current height so a switch can hold it.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      if (hold === null) lastH.current = el.offsetHeight;
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [hold]);

  useLayoutEffect(() => {
    if (prev.current === value) return;
    prev.current = value;
    setHold(lastH.current || null);
  }, [value]);

  return (
    <div ref={box} style={hold ? { minHeight: hold } : undefined}>
      <AnimatePresence mode="wait" initial={false} custom={dir}>
        <motion.div
          key={value}
          className={className}
          custom={dir}
          variants={
            reduce
              ? {
                  in: { opacity: 0 },
                  on: {
                    opacity: 1,
                    x: 0,
                    scaleX: 1,
                    scaleY: 1,
                    filter: "none",
                    transition: { duration: 0.15 },
                  },
                  out: { opacity: 0, transition: { duration: 0.1 } },
                }
              : {
                  in: (d: number) => ({
                    opacity: 0,
                    x: 56 * d,
                    scaleX: 1.08,
                    scaleY: 0.97,
                    filter: "blur(10px)",
                  }),
                  on: {
                    opacity: 1,
                    x: 0,
                    scaleX: 1,
                    scaleY: 1,
                    filter: "blur(0px)",
                    transition: {
                      type: "spring",
                      stiffness: 420,
                      damping: 36,
                      mass: 0.8,
                      opacity: { duration: 0.18, ease: cine },
                      filter: { duration: 0.28, ease: cine },
                    },
                    transitionEnd: { filter: "none" },
                  },
                  out: (d: number) => ({
                    opacity: 0,
                    x: -40 * d,
                    scaleX: 1.06,
                    scaleY: 0.98,
                    filter: "blur(8px)",
                    transition: { duration: 0.14, ease: [0.4, 0, 1, 1] },
                  }),
                }
          }
          initial="in"
          animate="on"
          exit="out"
          // Stretch from the side it travels from, so it reads as moving, not zooming.
          style={{ transformOrigin: dir > 0 ? "100% 50%" : "0% 50%" }}
          onAnimationComplete={(def) => {
            if (def === "on") setHold(null);
          }}
        >
          {children}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
