"use client";
// Page background: a grid of virtual MEMS accelerometers (physics in src/lib/landing/mems.ts).
// Each hairline is one sensor. It hangs along the apparent gravity it would read: straight down
// when nothing moves, swinging when the page scrolls or the pointer moves past.
// Cost control: one canvas, DPR capped at 2, sim sleeps when the field is at rest, stops when
// the tab is hidden; reduced motion / lite mode draws the rest state once and never animates.
import { useEffect, useRef } from "react";
import {
  createField,
  type MemsField,
  readingAt,
  stepField,
} from "@/lib/landing/mems";
import { useTier } from "./useCapability";

const G = 9.81;
/** px/s² of pointer or scroll -> m/s² of input. A display scale, chosen so a flick reads ~1 g. */
const PX_TO_MS2 = 1 / 900;

export function MemsBackground() {
  const ref = useRef<HTMLCanvasElement>(null);
  const tier = useTier();

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const still = tier === "lite";

    let field: MemsField = createField(1, 1, 40);
    let w = 0;
    let h = 0;
    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const spacing = w < 640 ? 36 : 34;
      field = createField(w, h, spacing);
    };
    resize();

    const ink = getComputedStyle(document.documentElement)
      .getPropertyValue("--color-text")
      .trim();
    const accent = getComputedStyle(document.documentElement)
      .getPropertyValue("--color-primary")
      .trim();

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      const L = field.spacing * 0.36;
      ctx.lineWidth = 1;
      ctx.lineCap = "round";
      // Two passes: calm needles in ink, deflected ones in the brand colour.
      for (const pass of [0, 1]) {
        ctx.strokeStyle = pass ? accent : ink;
        ctx.globalAlpha = pass ? 0.55 : 0.13;
        ctx.beginPath();
        for (let r = 0; r < field.rows; r++) {
          for (let q = 0; q < field.cols; q++) {
            const { fx, fy } = readingAt(field, q, r, G);
            // Apparent gravity = −reading. Normalise to a fixed length; tint by deviation.
            const gx = -fx;
            const gy = -fy;
            const m = Math.hypot(gx, gy) || 1;
            const dev = Math.hypot(fx, fy + G);
            if ((dev > 1.2 ? 1 : 0) !== pass) continue;
            const x = q * field.spacing;
            const y = r * field.spacing;
            const len = L * Math.min(1.8, m / G);
            ctx.moveTo(x, y);
            ctx.lineTo(x + (gx / m) * len, y + (gy / m) * len);
          }
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = ink;
      ctx.globalAlpha = 0.16;
      for (let r = 0; r < field.rows; r++)
        for (let q = 0; q < field.cols; q++)
          ctx.fillRect(
            q * field.spacing - 0.75,
            r * field.spacing - 0.75,
            1.5,
            1.5,
          );
      ctx.globalAlpha = 1;
    };

    if (still) {
      draw();
      const onResize = () => {
        resize();
        draw();
      };
      window.addEventListener("resize", onResize);
      return () => window.removeEventListener("resize", onResize);
    }

    // Pointer kinematics: finite differences, lightly smoothed (a raw 2nd difference is noisy).
    const ptr = { x: -9999, y: -9999, vx: 0, vy: 0, ax: 0, ay: 0, t: 0 };
    const onMove = (e: PointerEvent) => {
      const now = performance.now();
      const dt = Math.max(0.008, (now - ptr.t) / 1000);
      if (ptr.t && ptr.x > -9000) {
        const vx = (e.clientX - ptr.x) / dt;
        const vy = (e.clientY - ptr.y) / dt;
        ptr.ax = 0.6 * ptr.ax + 0.4 * ((vx - ptr.vx) / dt);
        ptr.ay = 0.6 * ptr.ay + 0.4 * ((vy - ptr.vy) / dt);
        ptr.vx = vx;
        ptr.vy = vy;
      }
      ptr.x = e.clientX;
      ptr.y = e.clientY;
      ptr.t = now;
      lastInput = now;
      wake();
    };
    // Scroll: content moves up when you scroll down, i.e. the "frame" accelerates by −ÿ_scroll.
    const scr = { y: window.scrollY, v: 0, a: 0 };
    const onScroll = () => {
      lastInput = performance.now();
      wake();
    };
    // "Coba sekarang" section: a real phone's apparent gravity (screen axes, m/s²). The field then
    // reads that phone: uniform input a = (−Gx, g − Gy) makes the steady reading equal to it.
    const ext = { on: false, ax: 0, ay: 0 };
    const onGravity = (e: Event) => {
      const d = (e as CustomEvent<{ gx: number; gy: number } | null>).detail;
      ext.on = !!d;
      ext.ax = d ? -d.gx : 0;
      ext.ay = d ? G - d.gy : 0;
      wake();
    };

    let raf = 0;
    let last = 0;
    let idle = 0;
    // Idle breeze: after IDLE_MS without input, a slow travelling wave (small amplitude, long
    // period) moves through the field so the page breathes. Text never moves; one touch stops it.
    let lastInput = performance.now();
    const IDLE_MS = 4000;
    const tick = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      const y = window.scrollY;
      const v = (scr.y - y) / dt;
      scr.a = 0.7 * scr.a + 0.3 * ((v - scr.v) / dt);
      scr.v = v;
      scr.y = y;
      const clamp = (x: number) => Math.max(-25, Math.min(25, x));
      const breezy = now - lastInput > IDLE_MS;
      // Wave: 0.9 m/s² peak, 9 s period, one wavelength across the screen, fading in over 2 s.
      const fadeIn = breezy
        ? Math.min(1, (now - lastInput - IDLE_MS) / 2000)
        : 0;
      const dev = stepField(
        field,
        {
          ax: ext.ax,
          ay: ext.ay + clamp(scr.a * PX_TO_MS2),
          px: breezy ? ((now / 9000) % 1) * w : ptr.x,
          py: breezy ? h * 0.5 : ptr.y,
          pax: breezy
            ? 0.9 * fadeIn * Math.sin(now / 1400)
            : clamp(ptr.ax * PX_TO_MS2),
          pay: breezy
            ? 0.5 * fadeIn * Math.cos(now / 1900)
            : clamp(ptr.ay * PX_TO_MS2),
          radius: breezy ? Math.max(w, h) * 0.35 : 150,
        },
        dt,
      );
      // Pointer acceleration decays when the pointer stops (no new events).
      ptr.ax *= 0.85;
      ptr.ay *= 0.85;
      draw();
      idle =
        dev < 0.02 && Math.abs(scr.a) < 1 && Math.abs(ptr.ax) < 1
          ? idle + 1
          : 0;
      // Sleep when settled; the breeze timer below wakes it again.
      raf = idle > 30 && !ext.on && !breezy ? 0 : requestAnimationFrame(tick);
    };
    const wake = () => {
      if (!raf && !document.hidden) {
        last = 0;
        idle = 0;
        raf = requestAnimationFrame(tick);
      }
    };
    const onResize = () => {
      resize();
      wake();
    };
    const onVis = () => {
      if (document.hidden) {
        cancelAnimationFrame(raf);
        raf = 0;
      } else wake();
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    window.addEventListener("rehat:gravity", onGravity);
    document.addEventListener("visibilitychange", onVis);
    draw();
    wake();
    const breezeTimer = setInterval(() => {
      if (performance.now() - lastInput > IDLE_MS) wake();
    }, 1000);
    return () => {
      clearInterval(breezeTimer);
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("rehat:gravity", onGravity);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [tier]);

  return (
    <canvas
      ref={ref}
      aria-hidden
      className="pointer-events-none fixed inset-0 z-0 h-dvh w-full"
    />
  );
}
