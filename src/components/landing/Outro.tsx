"use client";
// The ending. A tall, quiet section: the text stays pinned while the 3D camera pulls back to
// show every section card at once, out of focus (World3D reads this section's position).
// The quote assembles word by word with scroll; on lite devices it is simply there.
import { motion, useScroll, useTransform } from "motion/react";
import { useRef } from "react";
import { OUTRO } from "@/lib/landing/content";
import { DeviceCtas } from "./DeviceCtas";

function Word({
  w,
  i,
  n,
  progress,
}: {
  w: string;
  i: number;
  n: number;
  progress: ReturnType<typeof useScroll>["scrollYProgress"];
}) {
  const start = 0.12 + (i / n) * 0.45;
  const opacity = useTransform(progress, [start, start + 0.12], [0.08, 1]);
  const y = useTransform(progress, [start, start + 0.12], [18, 0]);
  const blur = useTransform(
    progress,
    [start, start + 0.12],
    ["blur(8px)", "blur(0px)"],
  );
  return (
    <motion.span style={{ opacity, y, filter: blur }} className="inline-block">
      {w}&nbsp;
    </motion.span>
  );
}

export function Outro() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end end"],
  });
  const words = OUTRO.lines.flatMap((l, li) =>
    l.split(" ").map((w) => ({ w, li })),
  );
  const noteOpacity = useTransform(scrollYProgress, [0.68, 0.82], [0, 1]);
  return (
    <section
      id="penutup"
      ref={ref}
      className="relative h-[220vh]"
      aria-label="Penutup"
    >
      <div className="sticky top-0 flex h-dvh flex-col items-center justify-center px-6 text-center">
        {/* Depth behind the quote: a quiet teal wash and a warm ember, dark mode only. */}
        <div aria-hidden className="outro-glow absolute inset-0" />
        <p className="font-display text-[clamp(2.4rem,7vw,6.2rem)] leading-[1.02] font-semibold tracking-tight">
          {OUTRO.lines.map((line, li) => (
            <span
              key={line}
              className={
                li === 1
                  ? "block font-serif font-normal italic text-primary"
                  : "block"
              }
            >
              {words
                .map((x, i) => ({ ...x, i }))
                .filter((x) => x.li === li)
                .map((x) => (
                  <Word
                    key={`${x.w}-${x.i}`}
                    w={x.w}
                    i={x.i}
                    n={words.length}
                    progress={scrollYProgress}
                  />
                ))}
            </span>
          ))}
        </p>
        <motion.div
          style={{ opacity: noteOpacity }}
          className="relative mt-8 flex flex-col items-center gap-6"
        >
          <div className="outro-note rounded-2xl">
            <p>{OUTRO.note}</p>
          </div>
          <DeviceCtas emphasis />
        </motion.div>
      </div>
    </section>
  );
}
