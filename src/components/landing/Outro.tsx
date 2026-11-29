"use client";
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from "motion/react";
import { useRef } from "react";
// Closing: one quiet sentence that grows into view as you arrive (scroll-linked scale, flat),
// the calls to action, then the footer with the disclaimer and every reference the page uses.
import { Glitch } from "@/components/fx/Glitch";
import { BrandMark } from "@/components/ui/Screen";
import { FOOTER_COPY, OUTRO, REFERENCES } from "@/lib/landing/content";
import { DeviceCtas } from "./DeviceCtas";
import { Reveal } from "./kit";

export function Outro() {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "center center"],
  });
  const scale = useTransform(scrollYProgress, [0, 1], [0.86, 1]);
  const opacity = useTransform(scrollYProgress, [0, 0.6], [0, 1]);

  return (
    <footer className="relative px-4 pt-16 pb-10 sm:px-6 sm:pt-28">
      <div ref={ref} className="mx-auto max-w-5xl text-center">
        <motion.h2
          style={reduce ? undefined : { scale, opacity }}
          className="font-display text-[2.6rem] font-semibold leading-[1.04] tracking-[-0.04em] text-balance sm:text-7xl"
        >
          {OUTRO.lines[0]}
          <br />
          <span className="text-gradient">{OUTRO.lines[1]}</span>
        </motion.h2>
        <Reveal delay={0.1}>
          <p className="mx-auto mt-6 max-w-xl text-lg text-muted">
            {OUTRO.note}
          </p>
          <div className="mt-9 flex justify-center">
            <DeviceCtas center />
          </div>
        </Reveal>
      </div>

      <div className="mx-auto mt-24 max-w-6xl border-t border-border/80 pt-8 sm:mt-32">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-center gap-2 font-display text-lg font-semibold tracking-tight">
            <BrandMark size={26} /> <Glitch hover>Rehat</Glitch>
          </div>
          <div className="max-w-xl space-y-2 text-sm text-muted">
            <p>{FOOTER_COPY.line}</p>
            <p className="font-medium text-text">{FOOTER_COPY.disclaimer}</p>
          </div>
        </div>
        <details className="group mt-8 text-sm text-muted">
          <summary className="cursor-pointer list-none font-medium text-text marker:hidden">
            <span className="underline decoration-border underline-offset-4 group-open:decoration-primary">
              Referensi ({REFERENCES.length})
            </span>
          </summary>
          <ol className="mt-4 space-y-3">
            {REFERENCES.map((r) => (
              <li key={r.id}>
                {r.cite}{" "}
                {r.doi && (
                  <a
                    href={`https://doi.org/${r.doi}`}
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono text-xs text-primary underline-offset-2 hover:underline"
                  >
                    doi:{r.doi}
                  </a>
                )}
                <div className="text-xs">Dipakai untuk: {r.usedFor}</div>
              </li>
            ))}
          </ol>
        </details>
      </div>
    </footer>
  );
}
