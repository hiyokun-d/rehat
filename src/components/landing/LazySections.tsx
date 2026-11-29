"use client";
// Below-the-fold landing sections whose CODE is heavy (the limit playground re-runs the safety
// pipeline; "Coba" carries the phone-sensor code). They download only when the reader gets near
// them, so a cheap phone on slow 4G spends its first seconds on the hero, not on code it may
// never reach. Text-only sections (FAQ, roles...) stay server-rendered as before.
//
// The placeholder keeps the section's id (so header links like #batas still land) and roughly
// its height (so the page does not jump when the real section arrives).
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";

// Reserved heights, measured 29 Nov 2026 (desktop 1261 / 885 px; phones are taller).
const H_BATAS = "min-h-[1500px] sm:min-h-[1260px]";
const H_COBA = "min-h-[1000px] sm:min-h-[885px]";

// While the code downloads, keep the SAME box (id + height). Rendering nothing here collapsed
// the page by ~1300 px mid-scroll, so header links landed in the wrong section (seen in test).
const Playground = dynamic(
  () => import("./Playground").then((m) => m.Playground),
  { ssr: false, loading: () => <Hold id="batas" className={H_BATAS} /> },
);
const TryItSection = dynamic(
  () => import("./TryItSection").then((m) => m.TryItSection),
  { ssr: false, loading: () => <Hold id="coba" className={H_COBA} /> },
);

function Hold({ id, className }: { id: string; className: string }) {
  return <div id={id} className={cn("scroll-mt-24", className)} />;
}

function WhenNear({
  id,
  className,
  children,
}: {
  id: string;
  /** min-height of the placeholder, close to the real section's height. */
  className: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // A link straight to this section (#batas) must show it, not an empty box.
    if (location.hash === `#${id}`) return setNear(true);
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setNear(true);
          io.disconnect();
        }
      },
      // ~1.5 screens ahead: enough time to download on slow 4G before it scrolls into view.
      { rootMargin: "150% 0px" },
    );
    io.observe(el);
    const onHash = () => location.hash === `#${id}` && setNear(true);
    window.addEventListener("hashchange", onHash);
    return () => {
      io.disconnect();
      window.removeEventListener("hashchange", onHash);
    };
  }, [id]);
  if (near) return <>{children}</>;
  return <div ref={ref} id={id} className={cn("scroll-mt-24", className)} />;
}

export function LazyPlayground() {
  return (
    <WhenNear id="batas" className={H_BATAS}>
      <Playground />
    </WhenNear>
  );
}

export function LazyTryIt() {
  return (
    <WhenNear id="coba" className={H_COBA}>
      <TryItSection />
    </WhenNear>
  );
}
