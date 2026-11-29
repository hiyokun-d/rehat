"use client";
// Full-area loader: the Rehat mark with a fast heartbeat (same mark as the boot splash and the
// Dynamic Island) while the caption says what is loading. Used instead of "Memuat...".
import { motion } from "motion/react";
import { RehatMark } from "@/components/ui/RehatMark";

export function Loader({ label = "Memuat" }: { label?: string }) {
  return (
    <output className="flex flex-col items-center justify-center gap-4 py-16">
      <RehatMark size={80} state="fast" />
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
