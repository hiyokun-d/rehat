"use client";
// One place for animation policy:
// - reducedMotion="user": the OS "reduce motion" setting drops transform/layout animation.
// - lite mode (src/lib/perf.ts) on weak devices: motion off ("always"), and <html data-lite>
//   switches off blur/glass/orbs in globals.css. Every screen and number stays the same.
import { MotionConfig } from "motion/react";
import { useEffect, useState } from "react";
import { detectLite } from "@/lib/perf";

export function MotionRoot({ children }: { children: React.ReactNode }) {
  const [lite, setLite] = useState(false);
  useEffect(() => {
    let alive = true;
    detectLite().then((l) => {
      if (!alive) return;
      setLite(l);
      if (l) document.documentElement.dataset.lite = "";
      else delete document.documentElement.dataset.lite;
    });
    return () => {
      alive = false;
    };
  }, []);
  return (
    <MotionConfig
      reducedMotion={lite ? "always" : "user"}
      transition={{ duration: 0.2, ease: "easeOut" }}
    >
      {children}
    </MotionConfig>
  );
}
