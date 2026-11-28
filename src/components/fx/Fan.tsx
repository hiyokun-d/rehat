"use client";
// "Multiplying" entrance: children start stacked on the first one and fan out to their places,
// so a grid reads as one thing splitting into many. Each child is wrapped; re-orders animate.
import { motion } from "motion/react";
import { Children, isValidElement } from "react";
import { soft } from "./springs";

export function Fan({
  children,
  className,
  axis = "y",
}: {
  children: React.ReactNode;
  className?: string;
  axis?: "x" | "y";
}) {
  const items = Children.toArray(children).filter(isValidElement);
  return (
    <div className={className}>
      {items.map((c, i) => (
        <motion.div
          key={c.key ?? i}
          // No `layout` here: it made every tile fly whenever anything above moved.
          initial={{
            opacity: 0,
            scale: 0.96,
            [axis]: -i * (axis === "y" ? 12 : 24),
          }}
          animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
          transition={{ ...soft, delay: i * 0.05 }}
        >
          {c}
        </motion.div>
      ))}
    </div>
  );
}
