"use client";
// Hooks around the pure demo simulation (src/lib/landing/sim.ts).
import { useReducedMotion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { demoSession, frameAt, type SimRun } from "@/lib/landing/sim";
import { useTier } from "./useCapability";

export function useDemoSession() {
  return useMemo(() => demoSession(), []);
}

/**
 * A looping clock over the demo run while the element is on screen. Re-renders at ~30 fps,
 * enough for numbers and an SVG gauge. Reduced motion: frozen on an informative moment.
 */
export function useLoopClock(run: SimRun, frozenAt: number) {
  const reduce = useReducedMotion();
  const tier = useTier();
  // Weak phones: 8 updates per second is still readable and costs a quarter of the work.
  const frameMs = tier === "lite" ? 125 : 33;
  const ref = useRef<HTMLDivElement>(null);
  const [t, setT] = useState(frozenAt);
  const tRef = useRef(frozenAt);
  useEffect(() => {
    if (reduce) {
      setT(frozenAt);
      return;
    }
    const el = ref.current;
    if (!el) return;
    let raf = 0;
    let visible = false;
    let t0 = performance.now();
    let lastSet = 0;
    const loop = (now: number) => {
      if (now - lastSet > frameMs) {
        lastSet = now;
        tRef.current = (now - t0) % run.durationMs;
        setT(tRef.current);
      }
      raf = requestAnimationFrame(loop);
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      cancelAnimationFrame(raf);
      if (visible) {
        t0 = performance.now() - tRef.current;
        raf = requestAnimationFrame(loop);
      }
    });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [reduce, run, frozenAt, frameMs]);
  return { ref, t, frame: frameAt(run, t) };
}
