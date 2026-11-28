"use client";
// Tab content that slides in from the side the new tab is on, with a blur morph between.
import { AnimatePresence, motion } from "motion/react";
import { useRef } from "react";
import { cine } from "./springs";

export function SwitchView<T extends string>({
  value,
  order,
  children,
}: {
  value: T;
  order: readonly T[];
  children: React.ReactNode;
}) {
  const prev = useRef(value);
  const dir = order.indexOf(value) >= order.indexOf(prev.current) ? 1 : -1;
  prev.current = value;
  return (
    <AnimatePresence mode="wait" initial={false} custom={dir}>
      <motion.div
        key={value}
        custom={dir}
        variants={{
          // Skew + horizontal stretch + heavy blur = reads as motion blur at speed.
          in: (d: number) => ({
            opacity: 0,
            x: 70 * d,
            skewX: -6 * d,
            scaleX: 1.04,
            filter: "blur(14px)",
          }),
          on: { opacity: 1, x: 0, skewX: 0, scaleX: 1, filter: "blur(0px)" },
          out: (d: number) => ({
            opacity: 0,
            x: -70 * d,
            skewX: 6 * d,
            scaleX: 1.04,
            filter: "blur(14px)",
          }),
        }}
        initial="in"
        animate="on"
        exit="out"
        transition={{ duration: 0.38, ease: cine }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}
