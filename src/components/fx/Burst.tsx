"use client";
// Particles flying out from the centre of the parent (which must be `relative`). Fires each time
// `fire` changes to a new truthy value. Used for finished actions (saved, sent, added).
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

const N = 14;
const PARTS = Array.from({ length: N }, (_, i) => ({ id: `p${i}`, i }));

export function Burst({
  fire,
  color = "var(--color-success)",
}: {
  fire: string | number | null | false;
  color?: string;
}) {
  const reduce = useReducedMotion();
  return (
    <AnimatePresence>
      {fire && !reduce ? (
        <span
          key={String(fire)}
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
          aria-hidden
        >
          {PARTS.map(({ id, i }) => {
            const a = (i / N) * Math.PI * 2 + (i % 2) * 0.2;
            const d = 38 + (i % 3) * 16;
            return (
              <motion.span
                key={id}
                className="absolute rounded-full"
                style={{
                  background: i % 3 === 0 ? "var(--color-primary)" : color,
                  width: i % 2 ? 6 : 4,
                  height: i % 2 ? 6 : 4,
                }}
                initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
                animate={{
                  x: Math.cos(a) * d,
                  y: Math.sin(a) * d,
                  opacity: 0,
                  scale: 0.3,
                }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.6, ease: [0.1, 0.8, 0.3, 1] }}
              />
            );
          })}
        </span>
      ) : null}
    </AnimatePresence>
  );
}
