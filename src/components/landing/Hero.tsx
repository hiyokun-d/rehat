"use client";
// Hero: the promise in one sentence, and a live instrument that is not a mock-up: the gauge is
// driven by the demo session running through the real edge pipeline (src/lib/landing/sim.ts).
// The card tilts toward the pointer (perspective transform) so it reads as a physical object.
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";
import { useRef } from "react";
import { AngleGauge } from "@/components/rehab/AngleGauge";
import { StatusPill } from "@/components/ui/StatusPill";
import { DEMO_ENVELOPE, HERO_COPY } from "@/lib/landing/content";
import { MEMS_F0_HZ, MEMS_ZETA } from "@/lib/landing/mems";
import { DeviceCtas } from "./DeviceCtas";
import { Em, Heading, IllustrativeTag, Readout } from "./primitives";
import { lastEvent, PHASE_UI } from "./simUi";
import { useDemoSession, useLoopClock } from "./useSim";
import { PhoneDock } from "./world/PhoneDock";
import { useWorldReady } from "./world/worldStore";

function Instrument() {
  const { run } = useDemoSession();
  const { ref, t, frame } = useLoopClock(run, 15_300);
  const cue = lastEvent(run, t, ["breach"], 2200);
  const ui = PHASE_UI[frame.phase];
  const s = frame.sample;
  const reduce = useReducedMotion();

  const rx = useMotionValue(0);
  const ry = useMotionValue(0);
  const srx = useSpring(rx, { stiffness: 120, damping: 16 });
  const sry = useSpring(ry, { stiffness: 120, damping: 16 });

  return (
    <motion.div
      ref={ref}
      onPointerMove={(e) => {
        if (reduce || e.pointerType !== "mouse") return;
        const r = e.currentTarget.getBoundingClientRect();
        ry.set(((e.clientX - r.left) / r.width - 0.5) * 14);
        rx.set(-((e.clientY - r.top) / r.height - 0.5) * 10);
      }}
      onPointerLeave={() => {
        rx.set(0);
        ry.set(0);
      }}
      style={{ rotateX: srx, rotateY: sry, transformPerspective: 900 }}
      className="relative w-full max-w-md rounded-[1.6rem] border border-ink-line bg-ink p-5 text-primary-fg shadow-[0_40px_80px_-40px_rgb(11_31_28/0.7)] [transform-style:preserve-3d]"
    >
      <div
        className="flex items-center justify-between gap-2"
        style={{ transform: "translateZ(30px)" }}
      >
        <div className="font-mono text-[0.7rem] uppercase tracking-[0.14em] text-white/60">
          Fleksi bahu · HP lengan kanan
        </div>
        <IllustrativeTag dark />
      </div>

      <div
        className="mt-3 rounded-2xl bg-surface p-3 text-text"
        style={{ transform: "translateZ(50px)" }}
      >
        <AngleGauge
          angleDeg={frame.angle}
          limitDeg={DEMO_ENVELOPE.maxAngleDeg}
          over={frame.over}
        />
        <div className="flex items-center justify-between gap-2 px-1 pb-1">
          <StatusPill tone={ui.tone} label={ui.label} />
          <span className="font-mono text-sm tabular-nums text-muted">
            rep {frame.reps}
          </span>
        </div>
      </div>

      <div
        className="mt-3 min-h-11"
        style={{ transform: "translateZ(40px)" }}
        aria-live="polite"
      >
        {cue ? (
          <motion.div
            key={cue.t}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-xl bg-danger px-3 py-2 text-sm font-medium text-danger-fg"
          >
            “{cue.cue}”{" "}
            <span className="opacity-80">
              · melewati batas yang diatur terapis
            </span>
          </motion.div>
        ) : (
          <div className="rounded-xl border border-white/10 px-3 py-2 text-sm text-white/60">
            Batas terapis: {DEMO_ENVELOPE.maxAngleDeg}° ·{" "}
            {DEMO_ENVELOPE.maxVelDegPerS}°/s · jeda deteksi{" "}
            {DEMO_ENVELOPE.debounceMs} ms
          </div>
        )}
      </div>

      <div
        className="mt-4 grid grid-cols-3 gap-3 border-t border-white/10 pt-3"
        style={{ transform: "translateZ(20px)" }}
      >
        <Readout label="aₓ" value={s ? s.ax.toFixed(2) : "--"} unit="m/s²" />
        <Readout label="a_y" value={s ? s.ay.toFixed(2) : "--"} unit="m/s²" />
        <Readout label="ω_z" value={s ? s.gz.toFixed(0) : "--"} unit="°/s" />
      </div>
      <p className="mt-3 font-mono text-[0.65rem] leading-relaxed text-white/45">
        Data sintetis, diproses kode pemantauan yang sama dengan HP.
      </p>
    </motion.div>
  );
}

export function Hero() {
  const worldReady = useWorldReady();
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start start", "end start"],
  });
  const y = useTransform(scrollYProgress, [0, 1], [0, -120]);
  const fade = useTransform(scrollYProgress, [0.45, 0.95], [1, 0]);

  return (
    <section
      ref={ref}
      className="relative overflow-hidden px-4 pt-28 pb-16 sm:px-6 sm:pt-36 sm:pb-24"
    >
      <motion.div
        style={{ y, opacity: fade }}
        className="relative mx-auto w-full max-w-6xl"
      >
        {/* Wide screens: the companion phone owns the top-right of the hero; the headline is
            kept narrower there so the two never touch. */}
        <PhoneDock
          mode="hero"
          className="absolute top-0 right-0 hidden h-[min(34rem,62vh)] w-[19rem] lg:block"
        />
        <div className="font-mono text-xs uppercase tracking-[0.16em] text-primary">
          {HERO_COPY.eyebrow}
        </div>
        <Heading as="h1" className="mt-5 max-w-5xl lg:max-w-[calc(100%-21rem)]">
          {HERO_COPY.titleA} <Em>{HERO_COPY.titleEm}</Em> {HERO_COPY.titleB}
        </Heading>

        <div className="mt-10 grid items-start gap-10 lg:grid-cols-[1fr_auto] lg:gap-16">
          <div className="max-w-xl space-y-7">
            <p className="font-body text-lg leading-relaxed text-muted sm:text-xl">
              {HERO_COPY.subtitle}
            </p>
            <DeviceCtas />
            <div className="max-w-md border-l-2 border-primary/40 pl-4">
              <p className="text-sm leading-relaxed text-muted">
                {HERO_COPY.fieldNote}
              </p>
              <p className="mt-1 font-mono text-[0.7rem] text-muted/80">
                ẍ + 2ζω₀ẋ + ω₀²x = −a · f₀ {MEMS_F0_HZ} Hz (diperlambat) · ζ{" "}
                {MEMS_ZETA.toFixed(3)} · Yazdi dkk. 1998
              </p>
            </div>
          </div>
          {/* With the 3D world running, the companion phone docks here instead of the 2D card
              (the card keeps the space, so nothing shifts). */}
          <div className="relative">
            <div className={worldReady ? "invisible lg:hidden" : undefined}>
              <Instrument />
            </div>
            <PhoneDock mode="hero" className="absolute inset-0 lg:hidden" />
          </div>
        </div>
      </motion.div>
    </section>
  );
}
