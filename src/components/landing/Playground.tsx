"use client";
// "You are the therapist": move the limits and the same synthetic movement is re-checked by the
// real EnvelopeChecker. The movement never changes; only the limits do, which is the point:
// what counts as "over the limit" is the therapist's decision, per patient.
// Layout: one wide panel, the chart is the hero and the controls sit under it like a console.
import { AnimatePresence, motion } from "motion/react";
import { useDeferredValue, useMemo, useState } from "react";
import { cn } from "@/lib/cn";
import { DEMO_ENVELOPE } from "@/lib/landing/content";
import { runPipeline } from "@/lib/landing/sim";
import type { BreachAction } from "@/lib/rehab/envelope";
import {
  Eyebrow,
  Glass,
  Heading,
  IllustrativeTag,
  Reveal,
  RollingNumber,
  Section,
  Segmented,
} from "./kit";
import { fmtTime } from "./simUi";
import { useDemoSession } from "./useSim";

const W = 1000;
const HA = 200; // angle chart height
const HV = 70; // velocity strip height
const ya = (v: number) => HA - (Math.min(140, v) / 140) * (HA - 12);
const yv = (v: number) => HV - (Math.min(300, v) / 300) * (HV - 6);
const LINE = { type: "spring", stiffness: 260, damping: 30 } as const;

function Range({
  label,
  value,
  min,
  max,
  step = 1,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit: string;
  onChange: (v: number) => void;
}) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <label className="block">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-medium text-muted">{label}</span>
        <span className="font-mono text-xl font-semibold tabular-nums">
          {value}
          <span className="text-sm text-muted">{unit}</span>
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="range mt-3 w-full"
        style={{ "--pct": `${pct}%` } as React.CSSProperties}
      />
    </label>
  );
}

export function Playground() {
  const { synth } = useDemoSession();
  const [maxAngle, setMaxAngle] = useState<number>(DEMO_ENVELOPE.maxAngleDeg);
  const [maxVel, setMaxVel] = useState<number>(DEMO_ENVELOPE.maxVelDegPerS);
  const [debounce, setDebounce] = useState<number>(DEMO_ENVELOPE.debounceMs);
  const [action, setAction] = useState<BreachAction>("CUE_AND_PAUSE");
  // Deferred: on a slow phone the slider stays responsive while the re-check catches up.
  const env = useDeferredValue({
    maxAngleDeg: maxAngle,
    maxVelDegPerS: maxVel,
    debounceMs: debounce,
  });
  const run = useMemo(
    () => runPipeline(synth, env, action),
    [synth, env, action],
  );
  const x = (t: number) => (t / run.durationMs) * W;
  const { angleD, velD, pausedD } = useMemo(() => {
    const px = (t: number) => (t / run.durationMs) * W;
    let a = "";
    let v = "";
    let p = "";
    let pen = false;
    const stride = Math.max(1, Math.floor(run.frames.length / 500));
    for (let i = 0; i < run.frames.length; i += stride) {
      const f = run.frames[i];
      if (f.angle === null) {
        pen = false;
        continue;
      }
      a += `${pen ? "L" : "M"}${px(f.t).toFixed(1)},${ya(f.angle).toFixed(1)}`;
      v += `${pen ? "L" : "M"}${px(f.t).toFixed(1)},${yv(f.vel).toFixed(1)}`;
      pen = true;
    }
    let start: number | null = null;
    for (const f of run.frames) {
      const off = f.phase === "paused" || f.phase === "lost";
      if (off && start === null) start = f.t;
      if (!off && start !== null) {
        p += `M${px(start)},0 H${px(f.t)} V${HA} H${px(start)} Z`;
        start = null;
      }
    }
    return { angleD: a, velD: v, pausedD: p };
  }, [run]);
  const breaches = run.events.filter((e) => e.kind === "breach");

  return (
    <Section id="batas" className="py-20 sm:py-32">
      <div className="grid items-end gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <div>
          <Reveal>
            <Eyebrow>Coba jadi terapis</Eyebrow>
          </Reveal>
          <Heading className="mt-3">Atur Batasnya, Lihat Responsnya</Heading>
        </div>
        <Reveal delay={0.1}>
          <p className="text-lg leading-relaxed text-muted">
            Gerakan yang sama bisa menghasilkan respons berbeda, tergantung
            batas yang ditetapkan terapis. Coba ubah batas sudut, kecepatan, dan
            jeda deteksi. Rehat akan memeriksa ulang rekaman gerakan yang sama
            menggunakan aturan pemeriksaan di HP. Angka sepenuhnya ditentukan
            oleh Anda, bukan oleh aplikasi.
          </p>
        </Reveal>
      </div>

      <Reveal delay={0.1} className="mt-10 sm:mt-14">
        <Glass className="overflow-hidden rounded-[2rem] p-4 sm:p-8">
          {/* Summary: numbers roll to their new value as the limits move. */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="grid w-full grid-cols-4 gap-3 sm:flex sm:w-auto sm:gap-8">
              {[
                {
                  label: "Lewat batas",
                  value: run.summary.breaches,
                  danger: run.summary.breaches > 0,
                },
                { label: "Lewat sudut", value: run.summary.angleBreaches },
                { label: "Terlalu cepat", value: run.summary.velocityBreaches },
                { label: "Repetisi", value: run.summary.reps },
              ].map((s) => (
                <div key={s.label}>
                  <div className="text-xs font-medium text-muted">
                    {s.label}
                  </div>
                  <div
                    className={cn(
                      "font-display text-2xl font-semibold tabular-nums tracking-tight sm:text-4xl",
                      s.danger ? "text-danger" : "text-text",
                    )}
                  >
                    <RollingNumber value={s.value} />
                  </div>
                </div>
              ))}
            </div>
            <IllustrativeTag />
          </div>

          <svg
            viewBox={`0 0 ${W} ${HA + HV + 34}`}
            className="mt-6 w-full"
            role="img"
            aria-label={`Grafik sudut dan kecepatan satu sesi dengan ${run.summary.breaches} kejadian lewat batas`}
          >
            <path d={pausedD} className="fill-warning/10" />
            {[0, 45, 90, 135].map((v) => (
              <g key={v}>
                <line
                  x1="0"
                  x2={W}
                  y1={ya(v)}
                  y2={ya(v)}
                  className="stroke-border"
                  strokeWidth="1"
                />
                <text
                  x="4"
                  y={ya(v) - 5}
                  className="fill-muted font-mono text-[16px]"
                >
                  {v}°
                </text>
              </g>
            ))}
            <motion.line
              x1="0"
              x2={W}
              initial={false}
              animate={{ y1: ya(maxAngle), y2: ya(maxAngle) }}
              transition={LINE}
              className="stroke-danger"
              strokeWidth="2.5"
              strokeDasharray="10 7"
            />
            <path
              d={angleD}
              fill="none"
              className="stroke-primary"
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <g transform={`translate(0 ${HA + 24})`}>
              <text x="4" y="-6" className="fill-muted font-mono text-[15px]">
                kecepatan
              </text>
              <motion.line
                x1="0"
                x2={W}
                initial={false}
                animate={{ y1: yv(maxVel), y2: yv(maxVel) }}
                transition={LINE}
                className="stroke-danger"
                strokeWidth="1.5"
                strokeDasharray="6 5"
              />
              <path
                d={velD}
                fill="none"
                className="stroke-series-1"
                strokeWidth="2"
              />
            </g>
            <AnimatePresence>
              {breaches.map((b) => (
                <motion.g
                  key={`${b.breachKind}-${Math.round(b.t / 200)}`}
                  initial={{ opacity: 0, scale: 0 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0 }}
                  transition={{ type: "spring", stiffness: 400, damping: 22 }}
                  style={{
                    originX: `${x(b.t)}px`,
                    originY: "0px",
                  }}
                >
                  <line
                    x1={x(b.t)}
                    x2={x(b.t)}
                    y1="0"
                    y2={HA + HV + 24}
                    className="stroke-danger"
                    strokeOpacity="0.45"
                  />
                  <circle
                    cx={x(b.t)}
                    cy={
                      b.breachKind === "angle"
                        ? ya(b.value ?? 0)
                        : HA + 24 + yv(b.value ?? 0)
                    }
                    r="8"
                    className="fill-danger stroke-surface"
                    strokeWidth="3"
                  />
                </motion.g>
              ))}
            </AnimatePresence>
          </svg>

          <div className="mt-6 grid gap-6 border-t border-border/70 pt-6 md:grid-cols-3">
            <Range
              label="Batas sudut"
              value={maxAngle}
              min={50}
              max={130}
              unit="°"
              onChange={setMaxAngle}
            />
            <Range
              label="Batas kecepatan"
              value={maxVel}
              min={60}
              max={260}
              step={5}
              unit="°/s"
              onChange={setMaxVel}
            />
            <Range
              label="Jeda deteksi"
              value={debounce}
              min={0}
              max={1000}
              step={50}
              unit=" ms"
              onChange={setDebounce}
            />
          </div>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
            <Segmented
              name="aksi"
              value={action}
              onChange={setAction}
              items={[
                { id: "CUE_AND_PAUSE", label: "Aba-aba + jeda" },
                { id: "CUE_ONLY", label: "Aba-aba saja" },
              ]}
            />
            <p className="max-w-sm text-sm text-muted">
              Area kuning = latihan dijeda atau tidak terpantau.
            </p>
          </div>

          <ul className="mt-6 grid gap-2 sm:grid-cols-2">
            <AnimatePresence initial={false} mode="popLayout">
              {breaches.length === 0 && (
                <motion.li
                  key="none"
                  layout
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="rounded-2xl bg-success-soft px-4 py-3 text-sm font-medium text-success"
                >
                  Tidak ada kejadian dengan batas ini.
                </motion.li>
              )}
              {breaches.slice(0, 4).map((b) => (
                <motion.li
                  key={`${b.breachKind}-${Math.round(b.t / 200)}`}
                  layout
                  initial={{ opacity: 0, y: 8, filter: "blur(4px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.35 }}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-surface-2/80 px-4 py-3 text-sm"
                >
                  <span className="min-w-0 truncate">{b.label}</span>
                  <span className="shrink-0 font-mono text-xs text-muted">
                    {fmtTime(b.t)}
                  </span>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </Glass>
      </Reveal>
    </Section>
  );
}
