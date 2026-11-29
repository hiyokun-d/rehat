"use client";
// Text that decodes itself once when it scrolls into view: each letter cycles through mono
// glyphs, then locks in from left to right (~0.6 s). Only for short labels (eyebrows), only once,
// never with reduced motion. Screen readers get the real text from the start (sr-only copy).
import { useEffect, useRef, useState } from "react";

const GLYPHS = "ABCDEFGHJKLMNPRSTUVWXYZ0123456789°/·";
const DURATION_MS = 650;

export function Scramble({ text }: { text: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(text);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (document.documentElement.dataset.lite !== undefined) return;
    let raf = 0;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        const t0 = performance.now();
        const step = (now: number) => {
          const k = Math.min(1, (now - t0) / DURATION_MS);
          const locked = Math.floor(k * text.length);
          let out = text.slice(0, locked);
          for (let i = locked; i < text.length; i++)
            out +=
              text[i] === " "
                ? " "
                : GLYPHS[(Math.random() * GLYPHS.length) | 0];
          setShown(out);
          if (k < 1) raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
      },
      { rootMargin: "0px 0px -15% 0px" },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [text]);

  return (
    <span ref={ref}>
      <span className="sr-only">{text}</span>
      <span aria-hidden>{shown}</span>
    </span>
  );
}
