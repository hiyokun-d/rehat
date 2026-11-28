"use client";
// Tab content that slides in from the side the new tab is on.
//
// Why it looked glitchy before: mode="wait" removed the old tab first, so for a moment the box
// had no content, the page got shorter and everything below jumped up and back. Now the box keeps
// its last height until the new tab is in (then eases to the new height), and the cross-slide is
// short and light (no skew, small blur that is removed afterwards).
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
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
          custom={dir}
          variants={{
            in: (d: number) => ({ opacity: 0, x: 24 * d, filter: "blur(4px)" }),
            on: {
              opacity: 1,
              x: 0,
              filter: "blur(0px)",
              transitionEnd: { filter: "none" },
            },
            out: (d: number) => ({
              opacity: 0,
              x: -24 * d,
              filter: "blur(4px)",
            }),
          }}
          initial="in"
          animate="on"
          exit="out"
          transition={{ duration: 0.18, ease: cine }}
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
