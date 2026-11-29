"use client";
// The page scrollbar, as an ECG trace. On desktop (fine pointer, >= md) it REPLACES the native
// scrollbar: the trace draws itself as you scroll, the glowing dot is the thumb, and you can
// click or drag anywhere on the rail to scroll. Wheel, keyboard, and trackpad scrolling are
// untouched (the page still scrolls natively; only the native bar is hidden, see globals.css).
// Phones / touch and lite mode keep the native scrollbar and never see this.
//
// Cheap on purpose (we design for the weakest device): no spring (it would keep rendering frames
// after scrolling stops), and the reveal is two opposite translateY transforms on a clipping box
// instead of animating clip-path, so the browser only moves layers and never repaints the trace.
// It only mounts its work when the media query matches; otherwise it renders nothing.
import { motion, useScroll, useTransform } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";

const H = 1000; // viewBox height; stretched to the viewport (non-scaling stroke keeps it crisp)
const BEAT = 70;
// One heartbeat going DOWN the rail: baseline x=12, P bump, Q dip, tall R, deep S, T bump.
const D = (() => {
  let d = "M12 0";
  for (let y = 0; y + BEAT <= H; y += BEAT) {
    d +=
      ` L12 ${y + 14} Q15.5 ${y + 18} 12 ${y + 22}` + // P
      ` L12 ${y + 26} L9.5 ${y + 28} L22 ${y + 32} L2 ${y + 37} L12 ${y + 40}` + // QRS
      ` L12 ${y + 45} Q17 ${y + 51} 12 ${y + 57} L12 ${y + BEAT}`; // T
  }
  return `${d} L12 ${H}`;
})();

const QUERY = "(min-width: 768px) and (pointer: fine)";

/** Mounts the rail only on desktop with a mouse and not in lite mode. */
export function ScrollEcg() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(QUERY);
    const root = document.documentElement;
    const sync = () => setOn(mq.matches && root.dataset.lite === undefined);
    sync();
    mq.addEventListener("change", sync);
    const mo = new MutationObserver(sync);
    mo.observe(root, { attributes: true, attributeFilter: ["data-lite"] });
    return () => {
      mq.removeEventListener("change", sync);
      mo.disconnect();
    };
  }, []);
  // The native page scrollbar is hidden only while the rail is really there (html.ecg-scroll).
  useEffect(() => {
    if (!on) return;
    document.documentElement.classList.add("ecg-scroll");
    return () => document.documentElement.classList.remove("ecg-scroll");
  }, [on]);
  return on ? <Rail /> : null;
}

function Rail() {
  const { scrollYProgress: p } = useScroll();
  const top = useTransform(p, (v) => `${v * 100}%`);
  // Reveal by height with transforms only: the box slides up by (1 - v), its content slides back
  // down by the same amount, so the trace stays put and only the visible part grows.
  const boxY = useTransform(p, (v) => `${-(1 - v) * 100}%`);
  const innerY = useTransform(p, (v) => `${(1 - v) * 100}%`);

  // Only when the page actually scrolls.
  const [scrollable, setScrollable] = useState(false);
  useEffect(() => {
    const check = () =>
      setScrollable(
        document.documentElement.scrollHeight > window.innerHeight + 4,
      );
    check();
    const ro = new ResizeObserver(check);
    ro.observe(document.body);
    window.addEventListener("resize", check);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", check);
    };
  }, []);

  // Click / drag on the rail = jump there (instant while dragging, so it tracks the pointer).
  const rail = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  const scrollTo = (clientY: number, smooth: boolean) => {
    const r = rail.current?.getBoundingClientRect();
    if (!r) return;
    const ratio = Math.min(1, Math.max(0, (clientY - r.top) / r.height));
    const max = document.documentElement.scrollHeight - window.innerHeight;
    window.scrollTo({
      top: ratio * max,
      behavior: smooth ? "smooth" : "instant",
    });
  };

  return (
    <div
      ref={rail}
      aria-hidden
      className={cn(
        "scroll-ecg group fixed inset-y-2 right-0 z-[60] w-5 cursor-pointer select-none touch-none",
        !scrollable && "invisible",
        dragging && "is-dragging",
      )}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        setDragging(true);
        scrollTo(e.clientY, true);
      }}
      onPointerMove={(e) => dragging && scrollTo(e.clientY, false)}
      onPointerUp={() => setDragging(false)}
      onPointerCancel={() => setDragging(false)}
    >
      <svg
        viewBox={`0 0 24 ${H}`}
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full opacity-60 transition-opacity group-hover:opacity-100"
      >
        <title>Posisi gulir</title>
        <path
          d={D}
          fill="none"
          stroke="var(--color-border)"
          strokeWidth="1.5"
          vectorEffect="non-scaling-stroke"
          strokeLinejoin="round"
        />
      </svg>
      <motion.div
        className="absolute inset-0 overflow-hidden"
        style={{ y: boxY }}
      >
        <motion.svg
          viewBox={`0 0 24 ${H}`}
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full"
          style={{ y: innerY }}
        >
          <title>Posisi gulir</title>
          <path
            d={D}
            fill="none"
            stroke="var(--color-primary)"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        </motion.svg>
      </motion.div>
      <motion.span
        style={{ top }}
        className="absolute left-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary shadow-[0_0_0_4px_color-mix(in_oklab,var(--color-primary)_25%,transparent),0_0_14px_var(--color-primary)] transition-[width,height] duration-150 group-hover:size-3.5 group-[.is-dragging]:size-4"
      />
    </div>
  );
}
