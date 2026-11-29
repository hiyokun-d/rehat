"use client";
// Route transition + loading state. A TransitionLink fires CURTAIN_EVENT: an ink panel wipes up
// over the page, shows where we are going and an indeterminate progress line while the next
// route loads, then lifts when the pathname changes. Mounted once in the root layout so it
// survives the navigation. If the route never changes (error, offline), it lifts after 8 s.
import { AnimatePresence, motion } from "motion/react";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { cine } from "./springs";

export const CURTAIN_EVENT = "rehat:curtain";
export const CURTAIN_MS = 520;

const NAMES: Record<string, string> = {
  "/dashboard": "Dashboard perawat",
  "/phone": "Aplikasi pasien",
  "/": "Rehat",
};

export function PageCurtain() {
  const path = usePathname();
  const [cover, setCover] = useState<{ label: string; from: string } | null>(
    null,
  );
  const pathRef = useRef(path);

  useEffect(() => {
    const on = (e: Event) => {
      const label = (e as CustomEvent<{ label: string }>).detail.label;
      setCover({ label: NAMES[label] ?? label, from: pathRef.current });
    };
    window.addEventListener(CURTAIN_EVENT, on);
    return () => window.removeEventListener(CURTAIN_EVENT, on);
  }, []);

  useEffect(() => {
    pathRef.current = path;
    if (cover && cover.from !== path) {
      const id = setTimeout(() => setCover(null), 180);
      return () => clearTimeout(id);
    }
  }, [path, cover]);

  useEffect(() => {
    if (!cover) return;
    const id = setTimeout(() => setCover(null), 8000);
    return () => clearTimeout(id);
  }, [cover]);

  return (
    <AnimatePresence>
      {cover && (
        <motion.div
          key="curtain"
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#0b1f1c] text-white"
          initial={{ clipPath: "inset(100% 0% 0% 0% round 40px)" }}
          animate={{ clipPath: "inset(0% 0% 0% 0% round 0px)" }}
          exit={{ clipPath: "inset(0% 0% 100% 0% round 40px)" }}
          transition={{ duration: CURTAIN_MS / 1000, ease: cine }}
        >
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25, duration: 0.4 }}
            className="text-center"
          >
            <div className="text-xs uppercase tracking-[0.3em] text-white/50">
              Membuka
            </div>
            <div className="mt-2 text-3xl font-semibold tracking-tight sm:text-5xl">
              {cover.label}
            </div>
          </motion.div>
          <div className="mt-8 h-px w-48 overflow-hidden bg-white/15">
            <motion.div
              className="h-full w-1/3 bg-[#5eead4]"
              animate={{ x: ["-100%", "300%"] }}
              transition={{
                duration: 1.1,
                repeat: Number.POSITIVE_INFINITY,
                ease: "easeInOut",
              }}
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
