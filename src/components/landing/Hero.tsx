"use client";
// Hero: one promise, centred, then the product itself. The phone below is not a mock-up: it is
// driven by the demo session running through the real edge pipeline (synthetic data).
// Scroll: the headline drifts up and fades while the phone grows slightly toward the reader,
// a flat (2D) scale, so the hand-off from words to product feels like one continuous move.
import { BellRing, ClipboardList, SlidersHorizontal } from "lucide-react";
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from "motion/react";
import { useRef } from "react";
import { DEMO_ENVELOPE, HERO_COPY } from "@/lib/landing/content";
import { DeviceCtas } from "./DeviceCtas";
import { EASE, WordReveal } from "./kit";
import { PhoneScreen } from "./PhoneScreen";
import { lastEvent } from "./simUi";
import { useDemoSession, useSimClock } from "./useSim";

const CHIPS = [
  {
    icon: SlidersHorizontal,
    title: "Batas dari terapis",
    body: `${DEMO_ENVELOPE.maxAngleDeg}° · ${DEMO_ENVELOPE.maxVelDegPerS}°/s (contoh)`,
    pos: "left-0 top-[18%]",
    delay: 1.1,
  },
  {
    icon: BellRing,
    title: "Aba-aba suara",
    body: "Saat lewat batas",
    pos: "right-0 top-[38%]",
    delay: 1.25,
  },
  {
    icon: ClipboardList,
    title: "Ringkasan ke terapis",
    body: "Bukan data mentah",
    pos: "left-[4%] bottom-[14%]",
    delay: 1.4,
  },
] as const;

function LivePhone() {
  const { run } = useDemoSession();
  const { ref, t, frame } = useSimClock(run, { frozenAt: 15_300 });
  const cue = lastEvent(run, t, ["breach"], 2200)?.cue ?? null;
  return (
    <div ref={ref}>
      <PhoneScreen frame={frame} cue={cue} />
    </div>
  );
}

export function Hero() {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start start", "end start"],
  });
  const textY = useTransform(scrollYProgress, [0, 0.5], [0, -60]);
  const textO = useTransform(scrollYProgress, [0, 0.4], [1, 0]);
  const phoneScale = useTransform(scrollYProgress, [0, 0.6], [1, 1.06]);
  const chipsY = useTransform(scrollYProgress, [0, 1], [0, -80]);

  return (
    <section
      ref={ref}
      className="relative overflow-x-clip px-4 pt-28 pb-10 sm:px-6 sm:pt-36"
    >
      <motion.div
        style={reduce ? undefined : { y: textY, opacity: textO }}
        className="mx-auto max-w-5xl text-center"
      >
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: EASE }}
          className="glass mx-auto inline-flex rounded-full px-4 py-1.5 text-sm font-medium text-muted"
        >
          {HERO_COPY.eyebrow}
        </motion.div>
        <h1 className="mt-6 font-display text-[2.6rem] font-semibold leading-[1.02] tracking-[-0.04em] text-balance sm:text-7xl lg:text-[5.75rem]">
          <WordReveal text={HERO_COPY.titleA} onMount delay={0.15} />
          <br />
          <WordReveal text={HERO_COPY.titleB} onMount delay={0.4} gradient />
        </h1>
        <motion.p
          initial={{ opacity: 0, y: 16, filter: "blur(6px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          transition={{ duration: 1, ease: EASE, delay: 0.75 }}
          className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-muted sm:text-xl"
        >
          {HERO_COPY.subtitle}
        </motion.p>
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, ease: EASE, delay: 0.9 }}
          className="mt-8 flex justify-center"
        >
          <DeviceCtas center />
        </motion.div>
      </motion.div>

      <div className="relative mx-auto mt-14 max-w-3xl sm:mt-20">
        <motion.div
          initial={{ opacity: 0, y: 60, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 1.4, ease: EASE, delay: 0.55 }}
        >
          <motion.div style={reduce ? undefined : { scale: phoneScale }}>
            <LivePhone />
          </motion.div>
        </motion.div>
        {/* Floating notes around the phone. Wide screens only: on a phone they would cover it. */}
        <motion.div
          style={reduce ? undefined : { y: chipsY }}
          className="pointer-events-none absolute inset-0 hidden md:block"
          aria-hidden
        >
          {CHIPS.map((c) => (
            <motion.div
              key={c.title}
              initial={{ opacity: 0, y: 20, filter: "blur(8px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              transition={{ duration: 1, ease: EASE, delay: c.delay }}
              className={`absolute ${c.pos}`}
            >
              <div className="glass float-soft flex items-center gap-3 rounded-2xl py-2.5 pr-4 pl-2.5">
                <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-fg">
                  <c.icon size={17} />
                </span>
                <span className="text-left">
                  <span className="block text-sm font-semibold">{c.title}</span>
                  <span className="block font-mono text-xs text-muted">
                    {c.body}
                  </span>
                </span>
              </div>
            </motion.div>
          ))}
        </motion.div>
      </div>
      <p className="mx-auto mt-8 max-w-md text-center text-xs text-muted">
        Data sintetis, diproses kode pemantauan yang sama dengan aplikasi HP.
        Semua angka adalah contoh, bukan nilai klinis.
      </p>
    </section>
  );
}
