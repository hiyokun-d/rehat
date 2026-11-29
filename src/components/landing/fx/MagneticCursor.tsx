"use client";
// A ring that trails the mouse and is pulled toward buttons and links (magnetic), growing over
// them. The normal cursor stays visible: the ring is decoration, never the only pointer.
// Only for mouse/trackpad on capable devices without reduced motion; touch phones never load it.
import { useEffect, useRef } from "react";
import { useTier } from "../useCapability";

const PULL = 0.35; // how far the ring moves from the pointer toward a target's centre
const EASE = 0.22; // per-frame chase factor at 60 fps

export function MagneticCursor() {
  const tier = useTier();
  const ring = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ring.current;
    if (!el || tier !== "full") return;
    if (!window.matchMedia("(pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const p = { x: -100, y: -100 };
    const c = { x: -100, y: -100, s: 1 };
    let target: Element | null = null;
    let raf = 0;
    let last = 0;
    const onMove = (e: PointerEvent) => {
      p.x = e.clientX;
      p.y = e.clientY;
      target =
        (e.target as Element | null)?.closest?.(
          "a, button, [role=tab], input[type=range]",
        ) ?? null;
      el.style.opacity = "1";
    };
    const onLeave = () => {
      el.style.opacity = "0";
    };
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = last ? Math.min(3, (now - last) / 16.7) : 1;
      last = now;
      let tx = p.x;
      let ty = p.y;
      let ts = 1;
      if (target) {
        const r = target.getBoundingClientRect();
        tx += (r.left + r.width / 2 - p.x) * PULL;
        ty += (r.top + r.height / 2 - p.y) * PULL;
        ts = 1.8;
      }
      const k = 1 - (1 - EASE) ** dt;
      c.x += (tx - c.x) * k;
      c.y += (ty - c.y) * k;
      c.s += (ts - c.s) * k;
      el.style.transform = `translate3d(${c.x - 18}px, ${c.y - 18}px, 0) scale(${c.s})`;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
    };
  }, [tier]);

  if (tier !== "full") return null;
  return (
    <div
      ref={ring}
      aria-hidden
      className="pointer-events-none fixed top-0 left-0 z-[80] size-9 rounded-full border border-primary/70 opacity-0 transition-opacity duration-300 will-change-transform"
    />
  );
}
