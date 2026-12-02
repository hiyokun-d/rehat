"use client";
// "Quick report": the last 7 days in one card, for someone who knows NOTHING about rehab.
// (team, 1 Dec 2026: "point what we meant, so line and then a box").
//
//   1. One plain sentence ("Pak X latihan 5 kali minggu ini…").
//   2. A week chart with CALLOUTS: a line drawn from the thing to a box that says what it is
//      (the red line = the therapist's limit, the highest bar, a green bar = safe, an empty day).
//      The bars grow, then each callout draws its line and pops its box, one after another.
//   3. Three big numbers that count up.
//
// It is a log of what happened, never a recovery score (AGENTS.md: adherence is not recovery).
// Bars are "highest arm height / therapist's limit" so two exercises with different limits share
// one scale; the limit itself always comes from the therapist's envelope stored with the session.
// Reduced motion / lite: everything is drawn at once, nothing animates.
import {
  BellRing,
  ChevronDown,
  Dumbbell,
  MoveUp,
  RotateCcw,
} from "lucide-react";
import { motion, useInView, useReducedMotionConfig } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { dayBuckets } from "@/lib/care/explain";
import { cn } from "@/lib/cn";

/** The subset of the report this card needs (CaregiverReport fits it). */
export interface QuickSession {
  status: "COMPLETED" | "CANNOT_DO" | "POSTPONED";
  startedAt: string | Date;
  breaches: number;
  limit: { maxAngleDeg: number } | null;
  attempt: { maxAngleDeg: number | null } | null;
}

// --- chart geometry (SVG units; the card is ~320 px wide on a phone, so 1 unit ~ 1 px) -------
const W = 320;
const _H = 330;
const BASE = 236; // bar baseline
const LIMIT_H = 116; // bar height at 100% of the limit
const LIMIT_Y = BASE - LIMIT_H;
const COL = 40;
const X0 = 20;
const BAR = 22;

type Tone = "danger" | "warning" | "ok" | "muted";
const FILL: Record<Tone, string> = {
  danger: "var(--color-danger)",
  warning: "var(--color-warning)",
  ok: "var(--color-success)",
  muted: "var(--color-muted)",
};

const toneOfRatio = (r: number): Tone =>
  r > 1 ? "danger" : r >= 0.85 ? "warning" : "ok";

export function QuickReport({
  sessions,
  name,
  now = Date.now(),
}: {
  sessions: QuickSession[];
  /** Patient's name for a caregiver; null = the patient reads it ("kamu"). */
  name: string | null;
  now?: number;
}) {
  const reduce = useReducedMotionConfig();
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.35 });
  const [run, setRun] = useState(0);
  const [min, setMin] = useState(false);
  const play = !reduce && inView;

  const data = useMemo(() => {
    const weekStart = now - 7 * 86_400_000;
    const week = sessions.filter(
      (s) => new Date(s.startedAt).getTime() >= weekStart,
    );
    const ratio = (s: QuickSession) =>
      s.attempt?.maxAngleDeg != null && s.limit?.maxAngleDeg
        ? s.attempt.maxAngleDeg / s.limit.maxAngleDeg
        : null;
    const days = dayBuckets(
      week.map((s) => ({
        status: s.status,
        startedAt: s.startedAt,
        peakRatio: ratio(s),
        breaches: s.breaches,
      })),
      now,
      7,
    );
    const done = week.filter((s) => s.status === "COMPLETED").length;
    const skipped = week.length - done;
    const over = week.filter((s) => s.breaches > 0).length;
    let best: QuickSession | null = null;
    for (const s of week)
      if ((ratio(s) ?? -1) > (best ? (ratio(best) ?? -1) : -1)) best = s;
    return {
      days,
      done,
      skipped,
      over,
      best,
      bestRatio: best ? ratio(best) : null,
    };
  }, [sessions, now]);

  const { days, done, skipped, over, best, bestRatio } = data;
  const subj = name ?? "Kamu";

  // One bar per day: highest arm height that day / the therapist's limit.
  const bars = days.map((d, i) => {
    const cx = X0 + i * COL + COL / 2;
    const r = d.peakRatio;
    const h = r == null ? 0 : Math.min(1.25, Math.max(0.06, r)) * LIMIT_H;
    return {
      d,
      i,
      cx,
      r,
      h,
      top: BASE - h,
      tone: r == null ? "muted" : toneOfRatio(r),
    } as const;
  });
  const bestDeg = best?.attempt?.maxAngleDeg;

  const sentence =
    done === 0
      ? `${subj} belum memiliki catatan sesi latihan dalam 7 hari terakhir.${skipped ? ` ${skipped} sesi tercatat tertunda atau tidak dapat diselesaikan.` : ""}`
      : `${subj} tercatat melakukan ${done} sesi latihan dalam 7 hari terakhir. ${
          over
            ? `Dari seluruh sesi tersebut, ${over} sesi memiliki catatan gerakan melewati batas yang ditetapkan terapis`
            : "Dari seluruh sesi tersebut, tidak ada gerakan yang melewati batas yang ditetapkan terapis"
        }${skipped ? `, sementara ${skipped} sesi tercatat tertunda atau tidak dapat diselesaikan.` : "."}`;

  const t0 = 0.15;
  const barsEnd = t0 + 7 * 0.06 + 0.35;
  const anim = (delay: number) =>
    play
      ? {
          transition: {
            delay,
            duration: 0.35,
            ease: [0.16, 1, 0.3, 1] as const,
          },
        }
      : { transition: { duration: 0 } };

  return (
    <section
      ref={ref}
      className="rounded-(--radius-card) border border-border/60 bg-surface p-4 shadow-(--shadow-card)"
    >
      <div className="mb-1 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setMin((v) => !v)}
          aria-expanded={!min}
          className="flex min-h-10 items-center gap-1 text-lg font-bold"
        >
          Quick report · 7 hari
          <motion.span animate={{ rotate: min ? -90 : 0 }}>
            <ChevronDown size={18} aria-hidden />
          </motion.span>
        </button>
        {!reduce && (
          <button
            type="button"
            onClick={() => setRun((r) => r + 1)}
            className="inline-flex min-h-10 items-center gap-1 px-2 text-sm font-semibold text-primary"
          >
            <RotateCcw size={14} aria-hidden /> Replay
          </button>
        )}
      </div>
      {!min && (
        <>
          <p className="text-base leading-snug">{sentence}</p>

          <div className="mt-3 grid grid-cols-3 gap-2">
            <Fact
              icon={Dumbbell}
              label="Sesi latihan"
              value={done}
              unit="kali"
              tone="ok"
              play={play}
              k={run}
            />
            <Fact
              icon={MoveUp}
              label="Sudut tertinggi tercatat"
              value={bestDeg != null ? Math.round(bestDeg) : null}
              unit="°"
              tone={bestRatio == null ? "muted" : toneOfRatio(bestRatio)}
              play={play}
              k={run}
            />
            <Fact
              icon={BellRing}
              label="Sesi dengan peringatan"
              value={over}
              unit="kali"
              tone={over ? "danger" : "muted"}
              play={play}
              k={run}
            />
          </div>

          <div className="mt-4 text-sm font-semibold">
            Grafik Aktivitas 7 Hari
          </div>

          <svg
            key={run}
            viewBox={`0 ${LIMIT_Y - 50} ${W} ${BASE - LIMIT_Y + 78}`}
            className="mt-3 w-full"
            role="img"
            aria-label={`Grafik 7 hari. ${sentence}`}
          >
            {/* safe band under the limit */}
            <motion.rect
              x={X0 - 6}
              y={LIMIT_Y}
              width={7 * COL + 12}
              height={LIMIT_H}
              rx={8}
              fill="var(--color-success)"
              initial={{ opacity: 0 }}
              animate={{ opacity: play || reduce ? 0.07 : 0 }}
              {...anim(0)}
            />
            <line
              x1={X0 - 6}
              x2={X0 + 7 * COL + 6}
              y1={BASE}
              y2={BASE}
              stroke="var(--color-border)"
              strokeWidth={2}
            />
            {bars.map((b) => {
              const label = new Date(b.d.day).toLocaleDateString("id-ID", {
                weekday: "short",
              });
              const today = b.i === 6;
              return (
                <g key={b.d.day}>
                  {b.r != null ? (
                    <motion.rect
                      x={b.cx - BAR / 2}
                      y={b.top}
                      width={BAR}
                      height={b.h}
                      rx={6}
                      fill={FILL[b.tone]}
                      style={{ transformBox: "fill-box", originY: 1 }}
                      initial={play ? { scaleY: 0 } : false}
                      animate={{ scaleY: 1 }}
                      transition={
                        play
                          ? {
                              delay: t0 + b.i * 0.06,
                              type: "spring",
                              stiffness: 160,
                              damping: 18,
                            }
                          : { duration: 0 }
                      }
                    />
                  ) : b.d.cannot || b.d.postponed ? (
                    <circle
                      cx={b.cx}
                      cy={BASE - 8}
                      r={5}
                      fill="none"
                      stroke="var(--color-muted)"
                      strokeWidth={2}
                    />
                  ) : (
                    <line
                      x1={b.cx - 6}
                      x2={b.cx + 6}
                      y1={BASE - 4}
                      y2={BASE - 4}
                      stroke="var(--color-muted)"
                      strokeWidth={3}
                      strokeLinecap="round"
                      opacity={0.5}
                    />
                  )}
                  {b.d.breaches > 0 && (
                    <circle
                      cx={b.cx}
                      cy={b.top - 9}
                      r={4}
                      fill="var(--color-danger)"
                    />
                  )}
                  <text
                    x={b.cx}
                    y={BASE + 18}
                    textAnchor="middle"
                    fontSize={12}
                    fontWeight={today ? 700 : 500}
                    fill={today ? "var(--color-fg)" : "var(--color-muted)"}
                  >
                    {today ? "Hari ini" : label}
                  </text>
                </g>
              );
            })}
            {/* the therapist's limit */}
            <motion.line
              x1={X0 - 6}
              x2={X0 + 7 * COL + 6}
              y1={LIMIT_Y}
              y2={LIMIT_Y}
              stroke="var(--color-danger)"
              strokeWidth={2.5}
              strokeDasharray="7 5"
              initial={play ? { pathLength: 0 } : false}
              animate={{ pathLength: 1 }}
              transition={
                play ? { delay: barsEnd - 0.2, duration: 0.5 } : { duration: 0 }
              }
            />

            <rect
              x={W - 96}
              y={LIMIT_Y - 42}
              width={92}
              height={20}
              rx={10}
              fill="var(--color-surface)"
            />
            <text
              x={W - 8}
              y={LIMIT_Y - 28}
              textAnchor="end"
              fontSize={12}
              fontWeight={700}
              fill="var(--color-danger)"
            >
              batas terapis
            </text>
          </svg>

          <div className="mt-2 space-y-1.5 text-sm text-muted">
            <p>
              Setiap batang menunjukkan sudut tertinggi gerakan lengan yang
              tercatat pada hari tersebut. Warna menunjukkan posisi gerakan
              terhadap batas dari terapis:
            </p>
            <ul className="space-y-0.5 pl-4">
              <li>Hijau: Dalam batas</li>
              <li>Kuning: Mendekati batas</li>
              <li>Merah: Melewati batas</li>
            </ul>
            <p>
              Titik merah menandakan adanya peringatan pada hari tersebut. Tidak
              ada batang berarti tidak ada sesi latihan yang tercatat.
            </p>
          </div>
        </>
      )}
    </section>
  );
}

const FACT_TEXT: Record<Tone, string> = {
  danger: "text-danger",
  warning: "text-warning",
  ok: "text-success",
  muted: "text-fg",
};

function Fact({
  icon: Icon,
  label,
  value,
  unit,
  tone,
  play,
  k,
}: {
  icon: typeof Dumbbell;
  label: string;
  value: number | null;
  unit: string;
  tone: Tone;
  play: boolean;
  k: number;
}) {
  const shown = useCountUp(value, play, k);
  return (
    <div className="rounded-(--radius-control) bg-surface-2 p-2.5 text-center">
      <Icon size={18} className={cn("mx-auto", FACT_TEXT[tone])} aria-hidden />
      <div
        className={cn(
          "mt-1 text-2xl leading-none font-bold tabular-nums",
          FACT_TEXT[tone],
        )}
      >
        {value == null ? "–" : shown}
        <span className="ml-0.5 text-sm font-semibold">
          {value == null ? "" : unit}
        </span>
      </div>
      <div className="mt-1 text-xs text-muted">{label}</div>
    </div>
  );
}

/** 0 -> value in ~0.7 s once (and again on Replay). One short rAF loop, then it stops. */
function useCountUp(value: number | null, play: boolean, k: number) {
  const [n, setN] = useState(play ? 0 : (value ?? 0));
  // biome-ignore lint/correctness/useExhaustiveDependencies: k restarts the count on Replay
  useEffect(() => {
    if (value == null) return;
    if (!play) {
      setN(value);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / 700);
      setN(Math.round(value * (1 - (1 - p) ** 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, play, k]);
  return n;
}
