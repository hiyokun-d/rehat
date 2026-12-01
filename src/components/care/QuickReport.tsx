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
import { BellRing, Dumbbell, MoveUp, RotateCcw } from "lucide-react";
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
const H = 330;
const BASE = 236; // bar baseline
const LIMIT_H = 116; // bar height at 100% of the limit
const LIMIT_Y = BASE - LIMIT_H;
const COL = 40;
const X0 = 20;
const BAR = 22;
const BOX_W = 150;
const BOX_H = 46;
const TOP_Y = 6;
const BOT_Y = 276;

type Tone = "danger" | "warning" | "ok" | "muted";
const FILL: Record<Tone, string> = {
  danger: "var(--color-danger)",
  warning: "var(--color-warning)",
  ok: "var(--color-success)",
  muted: "var(--color-muted)",
};

interface Callout {
  key: string;
  at: { x: number; y: number };
  slot: "tl" | "tr" | "bl" | "br";
  title: string;
  sub: string;
  tone: Tone;
}

const SLOT = {
  tl: { x: 4, y: TOP_Y },
  tr: { x: W - BOX_W - 4, y: TOP_Y },
  bl: { x: 4, y: BOT_Y },
  br: { x: W - BOX_W - 4, y: BOT_Y },
} as const;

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

  // Bars + which callouts to draw.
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
  const highest = bars.reduce<(typeof bars)[number] | null>(
    (m, b) => (b.r != null && (!m || (m.r ?? 0) < b.r) ? b : m),
    null,
  );
  const safe = [...bars]
    .reverse()
    .find((b) => b.r != null && b.tone === "ok" && b !== highest);
  const empty = [...bars].reverse().find((b) => b.r == null);
  const bestDeg = best?.attempt?.maxAngleDeg;
  const bestLimit = best?.limit?.maxAngleDeg;

  const callouts: Callout[] = [
    {
      key: "limit",
      at: { x: X0 + 18, y: LIMIT_Y },
      slot: "tl",
      title: "Garis merah",
      sub: "= batas dari terapis",
      tone: "danger",
    },
  ];
  if (highest && bestDeg != null)
    callouts.push({
      key: "high",
      at: { x: highest.cx, y: highest.top },
      slot: "tr",
      title: `Paling tinggi: ${Math.round(bestDeg)}°`,
      sub:
        (highest.r ?? 0) > 1
          ? "Lewat batas, HP kasih alert"
          : (highest.r ?? 0) >= 0.85
            ? "Mepet batas, masih oke"
            : `Aman, batasnya ${bestLimit ?? "–"}°`,
      tone: highest.tone,
    });
  if (safe)
    callouts.push({
      key: "safe",
      at: { x: safe.cx, y: safe.top + safe.h / 2 },
      slot: "bl",
      title: "Bar hijau = aman",
      sub: "Tinggi lengan hari itu",
      tone: "ok",
    });
  if (empty)
    callouts.push({
      key: "empty",
      at: { x: empty.cx, y: BASE - 4 },
      slot: safe && safe.i > empty.i ? "bl" : "br",
      title:
        empty.d.cannot || empty.d.postponed
          ? "Ditunda / nggak bisa"
          : "Kosong = nggak latihan",
      sub: "Nggak apa-apa, bukan gagal",
      tone: "muted",
    });
  // Two callouts must never share a box slot.
  const used = new Set<string>();
  for (const c of callouts) {
    if (used.has(c.slot))
      c.slot =
        (["tl", "tr", "bl", "br"] as const).find((s) => !used.has(s)) ?? c.slot;
    used.add(c.slot);
  }

  const sentence =
    done === 0
      ? `${subj} belum latihan minggu ini.${skipped ? ` ${skipped} kali ditunda / nggak bisa, nggak apa-apa.` : ""}`
      : `${subj} latihan ${done} kali minggu ini. ${
          over
            ? `${over} kali lewat batas dari terapis, sisanya aman.`
            : "Semua gerakan masih di bawah batas dari terapis."
        }${skipped ? ` ${skipped} kali ditunda / nggak bisa.` : ""}`;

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
        <h3 className="text-lg font-bold">Quick report · 7 hari</h3>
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
      <p className="text-base leading-snug">{sentence}</p>

      <div className="mt-3 grid grid-cols-3 gap-2">
        <Fact
          icon={Dumbbell}
          label="Latihan"
          value={done}
          unit="kali"
          tone="ok"
          play={play}
          k={run}
        />
        <Fact
          icon={MoveUp}
          label="Paling tinggi"
          value={bestDeg != null ? Math.round(bestDeg) : null}
          unit="°"
          tone={bestRatio == null ? "muted" : toneOfRatio(bestRatio)}
          play={play}
          k={run}
        />
        <Fact
          icon={BellRing}
          label="Lewat batas"
          value={over}
          unit="kali"
          tone={over ? "danger" : "muted"}
          play={play}
          k={run}
        />
      </div>

      <svg
        key={run}
        viewBox={`0 0 ${W} ${H}`}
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

        {callouts.map((c, k) => (
          <CalloutMark
            key={c.key}
            c={c}
            delay={barsEnd + 0.25 + k * 0.55}
            play={play}
          />
        ))}
      </svg>

      <p className="mt-1 text-xs text-muted">
        Ini catatan latihan aja, bukan nilai kesembuhan.
      </p>
    </section>
  );
}

/** A line from the thing to a box that names it: the line draws, then the box pops. */
function CalloutMark({
  c,
  delay,
  play,
}: {
  c: Callout;
  delay: number;
  play: boolean;
}) {
  const box = SLOT[c.slot];
  const top = c.slot[0] === "t";
  // Line ends on the box edge facing the chart, as close to the anchor as the box allows.
  const ex = Math.min(box.x + BOX_W - 16, Math.max(box.x + 16, c.at.x));
  const ey = top ? box.y + BOX_H : box.y;
  const color = FILL[c.tone];
  const d = `M ${c.at.x} ${c.at.y} L ${ex} ${ey}`;
  return (
    <g>
      <motion.path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        initial={play ? { pathLength: 0, opacity: 0 } : false}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={
          play ? { delay, duration: 0.35, ease: "easeOut" } : { duration: 0 }
        }
      />
      <motion.circle
        cx={c.at.x}
        cy={c.at.y}
        r={4.5}
        fill="var(--color-surface)"
        stroke={color}
        strokeWidth={2.5}
        initial={play ? { scale: 0 } : false}
        animate={{ scale: 1 }}
        style={{ transformBox: "fill-box", originX: 0.5, originY: 0.5 }}
        transition={
          play
            ? {
                delay: delay - 0.1,
                type: "spring",
                stiffness: 400,
                damping: 15,
              }
            : { duration: 0 }
        }
      />
      <motion.g
        initial={play ? { opacity: 0, scale: 0.85 } : false}
        animate={{ opacity: 1, scale: 1 }}
        style={{ transformBox: "fill-box", originX: 0.5, originY: top ? 1 : 0 }}
        transition={
          play
            ? {
                delay: delay + 0.3,
                type: "spring",
                stiffness: 320,
                damping: 20,
              }
            : { duration: 0 }
        }
      >
        <rect
          x={box.x}
          y={box.y}
          width={BOX_W}
          height={BOX_H}
          rx={10}
          fill="var(--color-surface)"
          stroke={color}
          strokeWidth={1.8}
        />
        <rect
          x={box.x}
          y={box.y + 8}
          width={4}
          height={BOX_H - 16}
          rx={2}
          fill={color}
        />
        <text
          x={box.x + 12}
          y={box.y + 19}
          fontSize={13}
          fontWeight={700}
          fill="var(--color-fg)"
        >
          {c.title}
        </text>
        <text
          x={box.x + 12}
          y={box.y + 36}
          fontSize={11.5}
          fill="var(--color-muted)"
        >
          {c.sub}
        </text>
      </motion.g>
    </g>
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
