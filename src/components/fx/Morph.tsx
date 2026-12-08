"use client";
// Loading is not a separate screen: the skeleton has the same shape as the content and morphs
// into it (blur + scale cross-fade, layout kept). <Morph loading={!data} skeleton={<Sk.../>}>.
import { AnimatePresence, motion } from "motion/react";
import { cn } from "@/lib/cn";

export function Morph({
  loading,
  skeleton,
  children,
  className,
}: {
  loading: boolean;
  skeleton: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <AnimatePresence mode="popLayout" initial={false}>
      <motion.div
        key={loading ? "sk" : "content"}
        className={className}
        initial={{ opacity: 0, filter: "blur(8px)", scale: 0.985 }}
        animate={{
          opacity: 1,
          filter: "blur(0px)",
          scale: 1,
          transitionEnd: { filter: "none" },
        }}
        exit={{ opacity: 0, filter: "blur(8px)", scale: 1.01 }}
        transition={{ duration: 0.35, ease: [0.2, 0.8, 0.2, 1] }}
        aria-busy={loading}
      >
        {loading ? skeleton : children}
      </motion.div>
    </AnimatePresence>
  );
}

/** A shimmering block. Size it with className (h-*, w-*, rounded-*). */
export function Sk({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "relative block overflow-hidden rounded-(--radius-control) bg-surface-2",
        className,
      )}
    >
      <motion.span
        className="absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/60 to-transparent dark:via-white/10"
        initial={{ x: "-100%" }}
        animate={{ x: "250%" }}
        transition={{
          duration: 1.3,
          repeat: Number.POSITIVE_INFINITY,
          ease: "easeInOut",
        }}
      />
    </span>
  );
}
