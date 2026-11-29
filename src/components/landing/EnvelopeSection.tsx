"use client";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { ExampleBadge } from "@/components/ui/Badge";
import { Slider } from "@/components/ui/Slider";
import { Tabs } from "@/components/ui/Tabs";
import { DEMO_ENVELOPE } from "@/lib/landing/content";
import { runPipeline } from "@/lib/landing/sim";
import type { BreachAction } from "@/lib/rehab/envelope";
import { Em, Eyebrow, Heading, Readout, Reveal, Section } from "./primitives";
import { fmtTime } from "./simUi";
import { useDemoSession } from "./useSim";
// "You are the therapist": move the limits and the same recorded (synthetic) movement is
// re-checked by the real EnvelopeChecker. The movement never changes; only the limits do, which
// is the whole point: what counts as "over the limit" is the therapist's decision, per patient.
import { PhoneDock } from "./world/PhoneDock";
import { tellPhone } from "./world/phoneBus";

const W = 1000;
const HA = 190; // angle chart height
const HV = 70; // velocity strip height
const ya = (v: number) => HA - (Math.min(140, v) / 140) * (HA - 12);
const yv = (v: number) => HV - (Math.min(300, v) / 300) * (HV - 6);

export function EnvelopeSection() {
  const { synth } = useDemoSession();
  const [maxAngle, setMaxAngle] = useState<number>(DEMO_ENVELOPE.maxAngleDeg);
  const [maxVel, setMaxVel] = useState<number>(DEMO_ENVELOPE.maxVelDegPerS);
  const [debounce, setDebounce] = useState<number>(DEMO_ENVELOPE.debounceMs);
  const [action, setAction] = useState<BreachAction>("CUE_AND_PAUSE");
  useEffect(() => tellPhone({ limitDeg: maxAngle }), [maxAngle]);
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

  const D = run.durationMs;
  const x = (t: number) => (t / D) * W;
  const { angleD, velD, pausedD } = useMemo(() => {
    const x = (t: number) => (t / run.durationMs) * W;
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
      a += `${pen ? "L" : "M"}${x(f.t).toFixed(1)},${ya(f.angle).toFixed(1)}`;
      v += `${pen ? "L" : "M"}${x(f.t).toFixed(1)},${yv(f.vel).toFixed(1)}`;
      pen = true;
    }
    // Shade paused / not-monitored spans.
    let start: number | null = null;
    for (const f of run.frames) {
      const off = f.phase === "paused" || f.phase === "lost";
      if (off && start === null) start = f.t;
      if (!off && start !== null) {
        p += `M${x(start)},0 H${x(f.t)} V${HA} H${x(start)} Z`;
        start = null;
      }
    }
    return { angleD: a, velD: v, pausedD: p };
  }, [run]);
  const breaches = run.events.filter((e) => e.kind === "breach");

  return (
    <Section id="batas" className="py-20 sm:py-32">
      <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-14">
        <Reveal>
          <Eyebrow n="06">Coba jadi terapis</Eyebrow>
          <Heading className="mt-4">
            Gerakannya sama. <Em>Batasnya</Em> yang Anda tentukan.
          </Heading>
          <p className="mt-5 text-lg leading-relaxed text-muted">
            Geser batas di bawah. Rekaman gerak yang sama diperiksa ulang oleh
            kode pemeriksa batas yang dipakai HP. Aplikasi tidak pernah memilih
            angka ini sendiri.
          </p>
          <div className="mt-6 space-y-5 rounded-[1.4rem] border border-border bg-surface p-5">
            <Slider
              label="Batas sudut"
              value={maxAngle}
              min={50}
              max={130}
              unit="°"
              onChange={setMaxAngle}
            />
            <Slider
              label="Batas kecepatan"
              value={maxVel}
              min={60}
              max={260}
              step={5}
              unit="°/s"
              onChange={setMaxVel}
            />
            <Slider
              label="Jeda deteksi"
              value={debounce}
              min={0}
              max={1000}
              step={50}
              unit=" ms"
              onChange={setDebounce}
            />
            <div>
              <div className="mb-2 font-medium">Aksi saat lewat batas</div>
              <Tabs
                items={[
                  { id: "CUE_AND_PAUSE", label: "Aba-aba + jeda" },
                  { id: "CUE_ONLY", label: "Aba-aba saja" },
                ]}
                value={action}
                onChange={setAction}
              />
            </div>
            <ExampleBadge />
          </div>
        </Reveal>

        <Reveal delay={0.08}>
          <div
            data-tilt
            className="rounded-[1.6rem] border border-ink-line bg-ink p-4 text-primary-fg sm:p-6"
          >
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
              <Readout
                label="Lewat batas"
                value={run.summary.breaches}
                tone={run.summary.breaches ? "danger" : "ok"}
              />
              <Readout
                label="Sudut / kecepatan"
                value={`${run.summary.angleBreaches} / ${run.summary.velocityBreaches}`}
              />
              <Readout label="Repetisi" value={run.summary.reps} />
              <Readout
                className="hidden sm:block"
                label="Sensor putus"
                value={run.summary.lost}
              />
            </div>

            <svg
              viewBox={`0 0 ${W} ${HA + HV + 34}`}
              className="mt-5 w-full"
              role="img"
              aria-label={`Grafik sudut dan kecepatan satu sesi contoh dengan ${run.summary.breaches} kejadian lewat batas`}
            >
              <path d={pausedD} fill="white" fillOpacity="0.06" />
              {[0, 45, 90, 135].map((v) => (
                <g key={v}>
                  <line
                    x1="0"
                    x2={W}
                    y1={ya(v)}
                    y2={ya(v)}
                    stroke="white"
                    strokeOpacity="0.07"
                  />
                  <text
                    x="4"
                    y={ya(v) - 4}
                    className="fill-white/40 font-mono text-[18px]"
                  >
                    {v}°
                  </text>
                </g>
              ))}
              <line
                x1="0"
                x2={W}
                y1={ya(maxAngle)}
                y2={ya(maxAngle)}
                stroke="var(--color-danger)"
                strokeWidth="2"
                strokeDasharray="8 6"
              />
              <path
                d={angleD}
                fill="none"
                stroke="#5eead4"
                strokeWidth="2.5"
                strokeLinejoin="round"
              />

              <g transform={`translate(0 ${HA + 24})`}>
                <text
                  x="4"
                  y="-6"
                  className="fill-white/40 font-mono text-[16px]"
                >
                  kecepatan
                </text>
                <line
                  x1="0"
                  x2={W}
                  y1={yv(maxVel)}
                  y2={yv(maxVel)}
                  stroke="var(--color-danger)"
                  strokeWidth="1.5"
                  strokeDasharray="6 5"
                />
                <path d={velD} fill="none" stroke="#93c5fd" strokeWidth="1.8" />
              </g>

              {breaches.map((b) => (
                <g key={b.t} transform={`translate(${x(b.t)} 0)`}>
                  <line
                    y1="0"
                    y2={HA + HV + 24}
                    stroke="var(--color-danger)"
                    strokeOpacity="0.6"
                  />
                  <circle
                    cy={
                      b.breachKind === "angle"
                        ? ya(b.value ?? 0)
                        : HA + 24 + yv(b.value ?? 0)
                    }
                    r="7"
                    fill="var(--color-danger)"
                    stroke="var(--color-ink)"
                    strokeWidth="2"
                  />
                </g>
              ))}
            </svg>

            <ul className="mt-4 space-y-1.5">
              {breaches.length === 0 && (
                <li className="text-sm text-white/60">
                  Tidak ada kejadian dengan batas ini.
                </li>
              )}
              {breaches.slice(0, 4).map((b) => (
                <li
                  key={b.t}
                  className="flex items-center justify-between gap-3 rounded-lg bg-white/5 px-3 py-2 text-sm"
                >
                  <span className="min-w-0 truncate">{b.label}</span>
                  <span className="shrink-0 font-mono text-xs text-white/50">
                    {fmtTime(b.t)}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-3 font-mono text-[0.68rem] leading-relaxed text-white/45">
              Area terang = latihan dijeda atau tidak terpantau. Dengan
              &quot;aba-aba saja&quot;, latihan tidak berhenti, jadi lebih
              banyak kejadian bisa tercatat.
            </p>
          </div>
          {/* The companion phone runs the reader's limit on the same movement. */}
          <PhoneDock
            mode="batas"
            className="mx-auto mt-6 hidden h-64 w-64 lg:block"
          />
        </Reveal>
      </div>
    </Section>
  );
}
