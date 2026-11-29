"use client";
// Hooks around the pure demo simulation (src/lib/landing/sim.ts).
import { useReducedMotionConfig } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { demoSession, frameAt, type SimRun } from "@/lib/landing/sim";
import { useTier } from "./useCapability";

export function useDemoSession() {
  return useMemo(() => demoSession(), []);
}

/**
 * A looping clock over [from, to) of the demo run, ticking only while the element is on screen.
 * Re-renders 20 times a second, enough for numbers and an SVG gauge (it eases between values).
 * Changing the range restarts at `from`. Reduced motion and lite (weak devices): frozen at
 * `frozenAt`.
 */
const FRAME_MS = 50;

export function useSimClock(
  run: SimRun,
  {
    from = 0,
    to = run.durationMs,
    frozenAt = from,
  }: { from?: number; to?: number; frozenAt?: number } = {},
) {
  // Weak devices (lite) and reduced motion get one still frame: each tick re-renders the whole
  // phone drawing, which measured as the biggest idle CPU cost on a 6x-throttled phone.
  const tier = useTier();
  const reduce = useReducedMotionConfig() || tier === "lite";
  const ref = useRef<HTMLDivElement>(null);
  const [t, setT] = useState(frozenAt);
  useEffect(() => {
    if (reduce) {
      setT(frozenAt);
      return;
    }
    const el = ref.current;
    if (!el) return;
    const span = Math.max(1, to - from);
    let raf = 0;
    let elapsed = 0;
    let t0 = 0;
    let lastSet = 0;
    setT(from);
    const loop = (now: number) => {
      if (now - lastSet > FRAME_MS) {
        lastSet = now;
        elapsed = (now - t0) % span;
        setT(from + elapsed);
      }
      raf = requestAnimationFrame(loop);
    };
    const io = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf);
      if (e.isIntersecting) {
        t0 = performance.now() - elapsed;
        raf = requestAnimationFrame(loop);
      }
    });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [reduce, from, to, frozenAt]);
  return { ref, t, frame: frameAt(run, t) };
}
