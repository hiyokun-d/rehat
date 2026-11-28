"use client";
// Exit effect: the element breaks into shards that fly apart. Wrap something that is about to be
// removed (an acknowledged alert, a closed help request) inside <AnimatePresence>:
//   <AnimatePresence>{open && <Shatter key="x">...</Shatter>}</AnimatePresence>
// While on screen it renders the content once. On exit it renders the content N times, each
// clipped to one shard, and throws the shards outward. Reduced motion: plain fade.
import {
  motion,
  useIsPresent,
  usePresence,
  useReducedMotion,
} from "motion/react";
import { useEffect } from "react";

// 3 x 3 grid of slightly irregular quads (percent coordinates).
const P = [0, 31, 68, 100];
const J = [0, 4, -3, 0];
const SHARDS = Array.from({ length: 9 }, (_, i) => {
  const r = Math.floor(i / 3);
  const c = i % 3;
  const x0 = P[c] + (c ? J[r] : 0);
  const x1 = P[c + 1] + (c < 2 ? J[r + 1] : 0);
  const y0 = P[r];
  const y1 = P[r + 1];
  return {
    id: `s${i}`,
    clip: `polygon(${x0}% ${y0}%, ${x1}% ${y0}%, ${x1}% ${y1}%, ${x0}% ${y1}%)`,
    dx: (c - 1) * 60 + (r - 1) * 12,
    dy: (r - 1) * 40 + 30,
    rot: (c - 1) * 18 + (r - 1) * -9,
  };
});

export function Shatter({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const present = useIsPresent();
  const [isPresent, safeToRemove] = usePresence();
  const reduce = useReducedMotion();
  useEffect(() => {
    if (!isPresent) {
      const t = setTimeout(safeToRemove, reduce ? 150 : 650);
      return () => clearTimeout(t);
    }
  }, [isPresent, safeToRemove, reduce]);

  if (present)
    return (
      <motion.div
        className={className}
        initial={{ opacity: 0, scale: 0.96, filter: "blur(4px)" }}
        animate={{
          opacity: 1,
          scale: 1,
          filter: "blur(0px)",
          transitionEnd: { filter: "none" },
        }}
      >
        {children}
      </motion.div>
    );
  if (reduce)
    return (
      <motion.div className={className} animate={{ opacity: 0 }}>
        {children}
      </motion.div>
    );
  return (
    <div className={`relative ${className ?? ""}`} aria-hidden>
      <div className="invisible">{children}</div>
      {SHARDS.map((s, i) => (
        <motion.div
          key={s.id}
          className="absolute inset-0"
          style={{ clipPath: s.clip }}
          initial={{ x: 0, y: 0, rotate: 0, opacity: 1 }}
          animate={{ x: s.dx, y: s.dy, rotate: s.rot, opacity: 0, scale: 0.9 }}
          transition={{
            duration: 0.6,
            ease: [0.3, 0, 0.8, 0.6],
            delay: (i % 3) * 0.03,
          }}
        >
          {children}
        </motion.div>
      ))}
    </div>
  );
}
