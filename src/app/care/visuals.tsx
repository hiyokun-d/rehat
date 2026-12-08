"use client";
// Visual explainers for the caregiver app. One idea everywhere: show the movement, don't just
// print it. Every number is explained four ways at once: the stickman (picture), the zone colour,
// one plain sentence, and the number itself (smallest).
//
// Perf (lowest-end phone, see memory "perf-lowest-device"): the replay updates React state ~12
// times a second and lets BodyBuddy's own spring smooth the motion in between, instead of a 60 fps
// loop. It plays once when scrolled into view and only replays on tap; with reduced motion / lite
// mode it shows a single still frame. Nothing animates forever.
import { ChartColumn, Play, RotateCcw } from "lucide-react";
import {
  AnimatePresence,
  motion,
  useInView,
  useReducedMotionConfig,
} from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  BodyBuddy,
  type BuddyGhost,
  type BuddySegment,
} from "@/components/care/BodyBuddy";
import { ZoneBar } from "@/components/care/ZoneBar";
import { zoneOf } from "@/lib/care/explain";
import {
  MIN_PAIR_DAY_GAP,
  MIN_TREND_SPAN_DAYS,
  theilSen,
} from "@/lib/care/triage";
import { cn } from "@/lib/cn";
import type { Cond } from "@/lib/live/condition";
import { exercisePlacement } from "@/lib/live/preview";

// --- the stickman for one exercise ------------------------------------------------

/** Stickman for one exercise: arm at `angle`, the therapist's limit as a dashed ghost arm. */
export function PosePic({
  slug,
  angle,
  limit,
  size = 140,
  bubble = null,
  annotate = false,
}: {
  slug: string | undefined;
  angle: number | null;
  limit: number | null | undefined;
  size?: number;
  bubble?: string | null;
  /** Line + box callouts on the figure (wide layout). */
  annotate?: boolean;
}) {
  const pl = exercisePlacement(slug) ?? {
    segment: "upper-arm" as const,
    side: "R" as const,
  };
  const z = zoneOf(angle, limit);
  const tone =
    z === "over"
      ? "danger"
      : z === "near"
        ? "warning"
        : z === "none"
          ? "muted"
          : "ok";
  const seg: BuddySegment[] = [
    { segment: pl.segment, side: pl.side, angleDeg: angle, tone },
  ];
  const ghosts: BuddyGhost[] =
    limit && (pl.segment === "upper-arm" || pl.segment === "forearm")
      ? [{ segment: pl.segment, side: pl.side, limitDeg: limit }]
      : [];
  const mood: Cond | null =
    z === "over"
      ? { code: "breach", tone: "danger", label: "", hint: "" }
      : z === "near"
        ? { code: "near-limit", tone: "warning", label: "", hint: "" }
        : { code: "running", tone: "ok", label: "", hint: "" };
  return (
    <BodyBuddy
      segments={seg}
      worst={mood}
      ghosts={ghosts}
      size={size}
      bubble={bubble}
      caption={null}
      annotate={annotate}
    />
  );
}

export function Legend() {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
      <span className="inline-flex items-center gap-1.5">
        <span className="inline-block h-0 w-5 border-t-2 border-dashed border-danger" />{" "}
        batas dari terapis
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="inline-block size-3 rounded-sm bg-success/25" /> zona
        aman
      </span>
    </div>
  );
}

// --- replay ----------------------------------------------------------------------

const STEP_MS = 80;
const UP_STEPS = 14; // ~1.1 s up
const HOLD_STEPS = 4; // ~0.3 s at the top
const DOWN_STEPS = 12; // ~1 s down
const CYCLES = 3;

/** Smooth 0..1..0 for one rep, eased so the arm slows near the top like a real movement. */
function frames(peak: number): number[] {
  const ease = (t: number) => 0.5 - Math.cos(Math.PI * t) / 2;
  const one = [
    ...Array.from({ length: UP_STEPS }, (_, i) => ease((i + 1) / UP_STEPS)),
    ...Array.from({ length: HOLD_STEPS }, () => 1),
    ...Array.from(
      { length: DOWN_STEPS },
      (_, i) => 1 - ease((i + 1) / DOWN_STEPS),
    ),
  ];
  // Reps 1 and 2 stop a bit lower: real sets warm up toward the peak.
  return [0.82, 0.92, 1].flatMap((k) => one.map((f) => f * k * peak));
}

function narrate(angle: number, limit: number, rising: boolean): string {
  const z = zoneOf(angle, limit);
  if (z === "over")
    return `Melewati batas gerakan yang ditetapkan terapis (${Math.round(limit)}°).`;
  if (z === "near") return "Masih dalam batas gerakan yang ditetapkan terapis.";
  if (z === "rest") return rising ? "Mulai dari bawah…" : "Turun, istirahat.";
  return rising ? "Naik… masih di zona hijau." : "Turun pelan-pelan.";
}

/**
 * Plays back a session's highest movement on the stickman: the arm goes up to the measured peak
 * and down again, three times, while the number, the zone bar and a caption follow along.
 * Illustration only: the real curve of the session is not stored (data minimisation), so this
 * draws a smooth movement that reaches the stored peak.
 */
export function SessionReplay({
  slug,
  peak,
  limit,
  size = 150,
  title = "Replay gerakan paling tinggi",
  className,
}: {
  slug: string | undefined;
  peak: number;
  limit: number;
  size?: number;
  title?: string;
  className?: string;
}) {
  const reduce = useReducedMotionConfig();
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.5 });
  const [angle, setAngle] = useState(reduce ? peak : 0);
  const [rising, setRising] = useState(true);
  const [rep, setRep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [maxSeen, setMaxSeen] = useState(reduce ? peak : 0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const stop = useCallback(() => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    setPlaying(false);
  }, []);

  const play = useCallback(() => {
    if (reduce) {
      setAngle(peak);
      setMaxSeen(peak);
      return;
    }
    stop();
    const f = frames(peak);
    const per = UP_STEPS + HOLD_STEPS + DOWN_STEPS;
    let i = 0;
    setMaxSeen(0);
    setPlaying(true);
    timer.current = setInterval(() => {
      if (i >= f.length) {
        stop();
        return;
      }
      const a = f[i];
      setAngle(a);
      setMaxSeen((m) => Math.max(m, a));
      setRising(i % per < UP_STEPS);
      setRep(Math.floor(i / per) + 1);
      i++;
    }, STEP_MS);
  }, [peak, reduce, stop]);

  // Play once the first time it is actually on screen; never loop.
  useEffect(() => {
    if (inView) play();
  }, [inView, play]);
  useEffect(() => stop, [stop]);

  const z = zoneOf(angle, limit);
  return (
    <div
      ref={ref}
      className={cn("rounded-(--radius-control) bg-surface-2 p-3", className)}
    >
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="text-sm font-semibold">{title}</span>
        <button
          type="button"
          onClick={play}
          disabled={playing}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-surface px-3 text-sm font-semibold text-primary disabled:opacity-50"
        >
          {playing ? (
            <>
              <Play size={14} aria-hidden /> Rep {rep}/{CYCLES}
            </>
          ) : (
            <>
              <RotateCcw size={14} aria-hidden /> Replay
            </>
          )}
        </button>
      </div>
      {/* Figure full width with callouts (what is the arm, the limit, the safe zone, the face). */}
      <div className="flex justify-center">
        <PosePic
          slug={slug}
          angle={angle}
          limit={limit}
          size={Math.max(size, 150)}
          annotate
        />
      </div>
      <div className="mt-2">
        <div className="flex min-w-0 items-center gap-3">
          <div
            className={cn(
              "text-4xl font-bold tabular-nums transition-colors",
              z === "over" && "text-danger",
              z === "near" && "text-warning",
              (z === "ok" || z === "rest") && "text-success",
            )}
            aria-live="off"
          >
            {Math.round(playing ? angle : maxSeen || angle)}°
          </div>
          <AnimatePresence mode="wait" initial={false}>
            <motion.p
              key={narrate(angle, limit, rising)}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.15 }}
              className="min-h-12 text-base"
            >
              {playing
                ? narrate(angle, limit, rising)
                : narrate(maxSeen || peak, limit, false).replace(
                    "Turun, istirahat.",
                    "Masih di zona hijau.",
                  )}
            </motion.p>
          </AnimatePresence>
        </div>
      </div>
      <ZoneBar
        className="mt-2"
        value={playing ? angle : maxSeen || angle}
        limit={limit}
      />
      <Legend />
    </div>
  );
}

/** One line per session peak, median dashed, like the therapist's 28-day trend. Descriptive only. */
export function TrendLine({
  points,
}: {
  points: { t: string; maxDeg: number }[];
}) {
  const [hover, setHover] = useState<number | null>(null);
  if (points.length < 2)
    return (
      <p className="text-base text-muted">Grafik muncul setelah 2 sesi.</p>
    );
  const W = 320;
  const H = 150;
  const L = 32;
  const ys = points.map((p) => p.maxDeg);
  const sorted = [...ys].sort((a, b) => a - b);
  const median =
    sorted.length % 2
      ? sorted[(sorted.length - 1) / 2]
      : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2;
  const y0 = Math.floor((Math.min(...ys, median) - 5) / 5) * 5;
  const y1 = Math.ceil((Math.max(...ys, median) + 5) / 5) * 5;
  const xs = points.map((p) => Date.parse(p.t));
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs, x0 + 1);
  const sx = (x: number) => L + ((x - x0) / (x1 - x0)) * (W - L - 8);
  const sy = (y: number) =>
    H - 22 - ((y - y0) / Math.max(1, y1 - y0)) * (H - 30);
  const days = (x1 - x0) / 86_400_000;
  const slopePerDay =
    days >= MIN_TREND_SPAN_DAYS
      ? theilSen(
          points.map((p, i) => ({ x: xs[i] / 86_400_000, y: p.maxDeg })),
          2,
          MIN_PAIR_DAY_GAP,
        )
      : null;
  const slope = slopePerDay === null ? null : slopePerDay * 7;
  const headline =
    slope === null
      ? "Sesinya belum cukup buat lihat arahnya."
      : Math.abs(slope) < 0.5
        ? "Puncak sudut cenderung stabil."
        : `Puncak sudut cenderung ${slope > 0 ? "naik" : "turun"} ${Math.abs(slope).toFixed(1)}° per minggu.`;
  const fmtDay = (t: string) =>
    new Date(t).toLocaleDateString("id-ID", { day: "numeric", month: "short" });
  const h = hover != null ? points[hover] : null;
  return (
    <div>
      <p className="flex items-center gap-2 text-base font-semibold">
        <ChartColumn size={18} className="text-primary" aria-hidden />
        {headline}
      </p>
      <p className="mt-1 text-sm text-muted">{points.length} sesi terakhir</p>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="mt-3 w-full"
        role="img"
        aria-label="Grafik puncak sudut per sesi"
      >
        {[y0, (y0 + y1) / 2, y1].map((v) => (
          <g key={v}>
            <line
              x1={L}
              x2={W}
              y1={sy(v)}
              y2={sy(v)}
              stroke="var(--color-border)"
            />
            <text
              x={L - 4}
              y={sy(v) + 3}
              textAnchor="end"
              fontSize="9"
              fill="var(--color-muted)"
            >
              {Math.round(v)}°
            </text>
          </g>
        ))}
        <line
          x1={L}
          x2={W}
          y1={sy(median)}
          y2={sy(median)}
          stroke="var(--color-primary)"
          strokeDasharray="4 3"
        />
        <polyline
          fill="none"
          stroke="var(--color-series-1)"
          strokeWidth={2}
          points={points
            .map((p) => `${sx(Date.parse(p.t))},${sy(p.maxDeg)}`)
            .join(" ")}
        />
        {points.map((p, i) => (
          // biome-ignore lint/a11y/noStaticElementInteractions: hover only repeats the value in the title
          <circle
            key={`${p.t}-${i}`}
            cx={sx(Date.parse(p.t))}
            cy={sy(p.maxDeg)}
            r={hover === i || i === points.length - 1 ? 5 : 3.5}
            fill={
              i === points.length - 1
                ? "var(--color-primary)"
                : "var(--color-series-1)"
            }
            stroke="var(--color-surface)"
            strokeWidth={1.5}
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
          >
            <title>{`${fmtDay(p.t)}: ${p.maxDeg.toFixed(1)}°`}</title>
          </circle>
        ))}
        <text x={L} y={H - 4} fontSize="9" fill="var(--color-muted)">
          {fmtDay(points[0].t)}
        </text>
        <text
          x={W}
          y={H - 4}
          fontSize="9"
          textAnchor="end"
          fill="var(--color-muted)"
        >
          {fmtDay(points[points.length - 1].t)}
        </text>
      </svg>
      <p className="mt-1 text-xs text-muted">
        {h
          ? `${fmtDay(h.t)} · puncak ${h.maxDeg.toFixed(1)}°`
          : "Garis putus = median sesi · titik = puncak tiap sesi"}
      </p>
    </div>
  );
}

// --- the session chart -------------------------------------------------------------

export interface ChartSession {
  id: string;
  startedAt: string | Date;
  peak: number;
  limit: number;
  label: string;
}

/**
 * One bar per session, the therapist's limit as a dashed line at a fixed height, bars coloured by
 * zone. Tap a bar to select it; the parent shows that session on the replay stickman.
 */
export function SessionChart({
  sessions,
  selected,
  onSelect,
}: {
  sessions: ChartSession[];
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  if (sessions.length === 0)
    return (
      <p className="text-base text-muted">
        Belum ada data gerakan yang tercatat.
      </p>
    );
  const H = 140;
  const LIMIT_Y = 0.7; // the limit always at 70% height, leaves room above for "over"
  return (
    <div>
      <div className="relative" style={{ height: H }}>
        {/* Green band = safe zone under the line. */}
        <div
          aria-hidden
          className="absolute inset-x-0 bottom-0 rounded-md bg-success/8"
          style={{ height: H * LIMIT_Y }}
        />
        <div
          aria-hidden
          className="absolute inset-x-0 z-10 border-t-2 border-dashed border-danger"
          style={{ bottom: H * LIMIT_Y }}
        />
        <span
          className="absolute left-0 z-20 mb-1 rounded-full bg-surface px-2 py-0.5 text-[11px] font-semibold text-danger shadow-sm"
          style={{ bottom: H * LIMIT_Y + 14 }}
        >
          batas terapis
        </span>
        <div className="absolute inset-0 flex items-end justify-center gap-2 px-1">
          {sessions.map((s, i) => {
            const r = Math.min(1.35, s.peak / (s.limit || 1));
            const z = zoneOf(s.peak, s.limit);
            const on = s.id === selected;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => onSelect(s.id)}
                aria-pressed={on}
                aria-label={`${s.label}: ${Math.round(s.peak)}°, batas ${Math.round(s.limit)}°`}
                className="flex h-full w-full max-w-9 flex-1 items-end"
              >
                <motion.span
                  className={cn(
                    "block w-full origin-bottom rounded-t-lg",
                    z === "over"
                      ? "bg-danger"
                      : z === "near"
                        ? "bg-warning"
                        : "bg-success",
                    on
                      ? "ring-2 ring-text ring-offset-2 ring-offset-surface"
                      : "opacity-75",
                  )}
                  style={{ height: `${r * LIMIT_Y * 100}%` }}
                  initial={{ scaleY: 0 }}
                  animate={{ scaleY: 1 }}
                  transition={{
                    duration: 0.5,
                    delay: Math.min(i, 10) * 0.05,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                />
              </button>
            );
          })}
        </div>
      </div>
      <div className="mt-1 flex justify-center gap-2 px-1">
        {sessions.map((s) => (
          <span
            key={s.id}
            className={cn(
              "w-full max-w-9 flex-1 truncate text-center text-[10px]",
              s.id === selected ? "font-semibold text-text" : "text-muted",
            )}
          >
            {s.label}
          </span>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
        <span className="inline-flex items-center gap-1">
          <span className="size-2.5 rounded-sm bg-success" /> aman
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="size-2.5 rounded-sm bg-warning" /> mepet batas
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="size-2.5 rounded-sm bg-danger" /> lewat batas
        </span>
      </div>
    </div>
  );
}
