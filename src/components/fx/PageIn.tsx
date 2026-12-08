"use client";
// A whole page (not a tab) arriving: rises a little, un-blurs and un-stretches on a spring, so
// screens never just pop in (team, 1 Dec 2026). Key it by the page so it plays on every switch,
// e.g. <PageIn key={patient.id}>. Plays once on mount, nothing loops. Lite / reduced motion:
// a short fade only.
import { motion, useReducedMotionConfig } from "motion/react";
import { useEffect, useRef } from "react";
import { cine } from "./springs";

export function PageIn({
  children,
  from = "right",
  className = "space-y-6",
}: {
  children: React.ReactNode;
  /** Screen spaces its direct children (space-y-6); this wrapper becomes that one child, so it
   *  re-applies the same gap to what it wraps. */
  className?: string;
  /** Where it comes from: "right" = going deeper (open a patient), "left" = going back. */
  from?: "right" | "left" | "below";
}) {
  const reduce = useReducedMotionConfig();
  const ref = useRef<HTMLDivElement>(null);

  // If lite / reduced-motion switches on after mount, Motion pauses transform transitions on
  // the element; explicitly clear any mid-flight transform/blur so the screen never stalls.
  useEffect(() => {
    if (!reduce || !ref.current) return;
    ref.current.style.transform = "";
    ref.current.style.filter = "";
  }, [reduce]);

  const x = from === "right" ? 64 : from === "left" ? -64 : 0;
  const y = from === "below" ? 28 : 0;
  return (
    <motion.div
      ref={ref}
      className={className}
      initial={
        reduce
          ? { opacity: 0 }
          : {
              opacity: 0,
              x,
              y,
              scaleX: from === "below" ? 0.98 : 1.08,
              scaleY: from === "below" ? 1.04 : 0.97,
              filter: "blur(12px)",
            }
      }
      animate={
        reduce
          ? { opacity: 1, x: 0, y: 0, scaleX: 1, scaleY: 1, filter: "none" }
          : {
              opacity: 1,
              x: 0,
              y: 0,
              scaleX: 1,
              scaleY: 1,
              filter: "blur(0px)",
              transitionEnd: { filter: "none", transform: "none" },
            }
      }
      transition={
        reduce
          ? { duration: 0.15 }
          : {
              type: "spring",
              stiffness: 360,
              damping: 34,
              mass: 0.9,
              opacity: { duration: 0.2, ease: cine },
              filter: { duration: 0.32, ease: cine },
            }
      }
      style={
        reduce
          ? { transform: "none", filter: "none" }
          : {
              transformOrigin:
                from === "right"
                  ? "100% 0%"
                  : from === "left"
                    ? "0% 0%"
                    : "50% 100%",
            }
      }
    >
      {children}
    </motion.div>
  );
}
