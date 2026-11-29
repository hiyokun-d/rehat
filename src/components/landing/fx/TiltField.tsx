"use client";
// One listener for every card marked `data-tilt`: the card turns toward the pointer in 3D and a
// soft glare follows it. Rotation chases its target with a per-frame lerp (0.14 at 60 fps,
// frame-rate independent), the same approach award-level WebGL sites use for cards, so motion
// feels weighted instead of snapping. Mouse/trackpad on capable devices only; touch never
// tilts (it would fight scrolling). Max 7 degrees: enough to feel physical, not enough to
// make text hard to read.
import { useEffect } from "react";
import { useTier } from "../useCapability";

const MAX_DEG = 7;
const CHASE = 0.14;

export function TiltField() {
  const tier = useTier();
  useEffect(() => {
    if (tier !== "full") return;
    if (!window.matchMedia("(pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const live = new Map<
      HTMLElement,
      { rx: number; ry: number; tx: number; ty: number }
    >();
    let hover: HTMLElement | null = null;
    let raf = 0;
    let last = 0;
    const onMove = (e: PointerEvent) => {
      const el =
        (e.target as Element | null)?.closest?.<HTMLElement>("[data-tilt]") ??
        null;
      if (hover && hover !== el) {
        const s = live.get(hover);
        if (s) {
          s.tx = 0;
          s.ty = 0;
        }
        hover.style.setProperty("--glare", "0");
      }
      hover = el;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      const s = live.get(el) ?? { rx: 0, ry: 0, tx: 0, ty: 0 };
      // Big panels tilt less: same feel at any size.
      const k = MAX_DEG * Math.min(1, 420 / Math.max(r.width, r.height));
      s.tx = (0.5 - py) * 2 * k;
      s.ty = (px - 0.5) * 2 * k;
      live.set(el, s);
      el.style.setProperty("--gx", `${(px * 100).toFixed(1)}%`);
      el.style.setProperty("--gy", `${(py * 100).toFixed(1)}%`);
      el.style.setProperty("--glare", "1");
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const tick = (now: number) => {
      const dt = last ? Math.min(3, (now - last) / 16.7) : 1;
      last = now;
      const a = 1 - (1 - CHASE) ** dt;
      for (const [el, s] of live) {
        s.rx += (s.tx - s.rx) * a;
        s.ry += (s.ty - s.ry) * a;
        if (
          Math.abs(s.rx) + Math.abs(s.ry) < 0.02 &&
          s.tx === 0 &&
          s.ty === 0
        ) {
          el.style.transform = "";
          live.delete(el);
          continue;
        }
        el.style.transform = `perspective(1000px) rotateX(${s.rx.toFixed(2)}deg) rotateY(${s.ry.toFixed(2)}deg)`;
      }
      raf = live.size ? requestAnimationFrame(tick) : 0;
      if (!raf) last = 0;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(raf);
      for (const el of live.keys()) el.style.transform = "";
    };
  }, [tier]);
  return null;
}
