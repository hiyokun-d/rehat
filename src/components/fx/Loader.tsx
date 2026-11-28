"use client";
// Full-area loader: the Rehat mark morphs between shapes (circle -> rounded square -> blob)
// while the caption says what is loading. Used instead of "Memuat...".
import { motion, useReducedMotion } from "motion/react";

const SHAPES = [
  "M50,10 C72,10 90,28 90,50 C90,72 72,90 50,90 C28,90 10,72 10,50 C10,28 28,10 50,10 Z",
  "M30,12 C42,12 58,12 70,12 C82,12 88,18 88,30 C88,50 88,70 88,70 C88,82 82,88 70,88 C50,88 30,88 30,88 C18,88 12,82 12,70 C12,50 12,30 12,30 C12,18 18,12 30,12 Z",
  "M52,8 C76,14 94,30 86,56 C80,78 64,94 42,88 C20,84 6,66 12,44 C16,24 30,4 52,8 Z",
];

export function Loader({ label = "Memuat" }: { label?: string }) {
  const reduce = useReducedMotion();
  return (
    <output className="flex flex-col items-center justify-center gap-4 py-16">
      <svg viewBox="0 0 100 100" className="size-20" aria-hidden="true">
        <title>Rehat</title>
        <defs>
          <linearGradient id="rehat-g" x1="0" x2="1" y1="0" y2="1">
            <stop offset="0" stopColor="var(--color-primary)" />
            <stop offset="1" stopColor="var(--color-series-1)" />
          </linearGradient>
        </defs>
        <motion.path
          fill="url(#rehat-g)"
          initial={{ d: SHAPES[0] }}
          animate={
            reduce
              ? undefined
              : { d: [...SHAPES, SHAPES[0]], rotate: [0, 90, 180, 360] }
          }
          transition={{
            duration: 2.4,
            repeat: Number.POSITIVE_INFINITY,
            ease: "easeInOut",
          }}
          style={{ originX: "50px", originY: "50px" }}
        />
        <motion.path
          d="M30 52 L42 52 L48 38 L56 64 L62 52 L72 52"
          fill="none"
          stroke="white"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: [0, 1, 1, 0] }}
          transition={{ duration: 2.4, repeat: Number.POSITIVE_INFINITY }}
        />
      </svg>
      <div className="flex items-center gap-1 text-lg font-semibold text-text">
        {label}
        {[0, 1, 2].map((i) => (
          <motion.span
            key={i}
            animate={{ y: [0, -5, 0], opacity: [0.3, 1, 0.3] }}
            transition={{
              duration: 0.9,
              repeat: Number.POSITIVE_INFINITY,
              delay: i * 0.15,
            }}
          >
            .
          </motion.span>
        ))}
      </div>
    </output>
  );
}
