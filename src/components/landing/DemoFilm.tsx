"use client";
// The demo "film": one synthetic home session, scrubbed by scroll like a video timeline.
// Left: the patient's phone. Right: the therapist's dashboard. Both are views of the same
// simulation run (src/lib/landing/sim.ts), so every number on screen came out of the real
// pipeline. The Play button advances time and scrolls the page to match; any manual scroll
// takes back control. An internet outage is added on top to show the offline queue: safety
// decisions keep running on the phone, events reach the dashboard when the link returns.
import { CloudOff, Pause, Play, RotateCcw, Wifi } from "lucide-react";
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useScroll,
} from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { BodyBuddy } from "@/components/care/BodyBuddy";
import { type ChartPoint, LiveChart } from "@/components/LiveChart";
import { AngleGauge } from "@/components/rehab/AngleGauge";
import { Badge } from "@/components/ui/Badge";
import { Stat } from "@/components/ui/Stat";
import { StatusPill } from "@/components/ui/StatusPill";
import { cn } from "@/lib/cn";
import { DEMO_ENVELOPE, FILM_CHAPTERS } from "@/lib/landing/content";
import { frameAt, framesUntil, type SimEvent } from "@/lib/landing/sim";
import { CONDITIONS, type Cond, type CondCode } from "@/lib/live/condition";
import { Em, Eyebrow, Heading } from "./primitives";
import { fmtTime, lastEvent, PHASE_UI } from "./simUi";
import { useTier } from "./useCapability";
import { useDemoSession } from "./useSim";

/** Illustrative outage window (ms into the film). Not tied to anything in the pipeline. */
const NET_OFF = { from: 19_500, to: 27_000 };
const DELIVERY_MS = 600; // illustrative latency phone -> server -> dashboard
const TAIL_MS = 2500;

const deliveredAt = (e: SimEvent) =>
  e.t >= NET_OFF.from && e.t < NET_OFF.to
    ? NET_OFF.to + DELIVERY_MS
    : e.t + DELIVERY_MS;

/** Scrolls so the pinned film sits at fraction f (0..1) of its scroll span. */
function scrollFilmTo(el: HTMLElement | null, f: number, smooth: boolean) {
  if (!el) return;
  const top = el.getBoundingClientRect().top + window.scrollY;
  const span = el.offsetHeight - window.innerHeight;
  window.scrollTo({
    top: top + f * span,
    behavior: smooth ? "smooth" : "instant",
  });
}

export function DemoFilm() {
  const { run } = useDemoSession();
  const D = run.durationMs + TAIL_MS;
  const wrap = useRef<HTMLElement>(null);
  const tier = useTier();
  const quant = tier === "lite" ? 120 : 40; // state updates per ms of film; fewer on weak phones
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);

  const { scrollYProgress } = useScroll({
    target: wrap,
    offset: ["start start", "end end"],
  });
  useMotionValueEvent(scrollYProgress, "change", (p) => {
    const nt = Math.round((Math.min(1, Math.max(0, p)) * D) / quant) * quant;
    setT((old) => (old === nt ? old : nt));
  });

  const scrollToTime = (ms: number, smooth = false) =>
    scrollFilmTo(wrap.current, ms / D, smooth);

  // Play: real-time playback that drives the scroll position. Wheel/touch/keys pause it.
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    let cur = (scrollYProgress.get() || 0) * D;
    if (cur >= D - 50) cur = 0;
    const step = (now: number) => {
      cur = Math.min(D, cur + (now - last));
      last = now;
      scrollFilmTo(wrap.current, cur / D, false);
      if (cur >= D) setPlaying(false);
      else raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    const stop = () => setPlaying(false);
    window.addEventListener("wheel", stop, { passive: true });
    window.addEventListener("touchstart", stop, { passive: true });
    window.addEventListener("keydown", stop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("wheel", stop);
      window.removeEventListener("touchstart", stop);
      window.removeEventListener("keydown", stop);
    };
  }, [playing, D, scrollYProgress]);

  const chapters = useMemo(
    () =>
      FILM_CHAPTERS.map((c) => {
        if (c.event === "start") return { ...c, at: 0 };
        const ev = run.events.filter((e) => e.kind === c.event)[c.nth];
        return { ...c, at: Math.max(0, (ev?.t ?? 0) - c.leadMs) };
      }),
    [run],
  );
  const chapter = [...chapters].reverse().find((c) => t >= c.at) ?? chapters[0];
  const frame = frameAt(run, Math.min(t, run.durationMs));
  const ui = PHASE_UI[t > run.durationMs ? "done" : frame.phase];
  const cue = lastEvent(run, t, ["breach"], 2400);
  const offline = t >= NET_OFF.from && t < NET_OFF.to;
  const queued = run.events.filter(
    (e) =>
      (e.kind === "breach" || e.kind === "lost") &&
      e.t <= t &&
      deliveredAt(e) > t,
  );
  const delivered = run.events.filter(
    (e) =>
      (e.kind === "breach" || e.kind === "lost" || e.kind === "done") &&
      deliveredAt(e) <= t,
  );
  const sessionDone = t >= run.durationMs + DELIVERY_MS;

  // Dashboard live chart sees data only while online.
  const chartPts = useRef<ChartPoint[]>([]);
  const liveT = offline ? NET_OFF.from : t;
  useEffect(() => {
    chartPts.current = framesUntil(
      run,
      Math.min(liveT, run.durationMs),
      900,
    ).map((f) => ({ t: f.t, v: f.angle ?? 0 }));
  }, [run, liveT]);

  const condCode: CondCode =
    t > run.durationMs
      ? "idle"
      : frame.phase === "lost"
        ? "sensor-lost"
        : cue
          ? "breach"
          : frame.phase === "paused"
            ? "paused"
            : frame.phase === "calibrating"
              ? "calibrating"
              : frame.angle !== null &&
                  frame.angle > DEMO_ENVELOPE.maxAngleDeg * 0.85
                ? "near-limit"
                : "running";
  const worst: Cond = {
    code: offline ? "offline" : condCode,
    ...CONDITIONS[offline ? "offline" : condCode],
  };

  const markers = run.events.filter((e) => e.kind !== "done");

  return (
    <section
      id="demo"
      ref={wrap}
      className="relative"
      style={{ height: "640vh" }}
    >
      <div className="sticky top-0 h-dvh px-2 pt-14 pb-2 sm:px-4 sm:pt-16 sm:pb-4">
        <div className="relative mx-auto flex h-full max-w-7xl flex-col overflow-hidden rounded-[1.8rem] bg-ink text-primary-fg">
          {/* Title + caption */}
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 px-4 pt-4 sm:px-7 sm:pt-6">
            <div className="min-w-0">
              <Eyebrow n="03" tone="dark">
                Demo · satu sesi di rumah
              </Eyebrow>
              <Heading className="mt-2 !text-2xl text-white sm:!text-4xl">
                Dari HP pasien ke <Em>meja terapis</Em>.
              </Heading>
            </div>
            <div className="flex items-center gap-2 font-mono text-[0.68rem] text-white/50">
              <span className="rounded-full bg-warning-soft/15 px-2 py-0.5 uppercase text-warning-soft">
                Contoh · data sintetis
              </span>
              <span className="hidden sm:inline">
                batas {DEMO_ENVELOPE.maxAngleDeg}° ·{" "}
                {DEMO_ENVELOPE.maxVelDegPerS}°/s · {DEMO_ENVELOPE.debounceMs} ms
              </span>
            </div>
          </div>

          <div aria-live="polite" className="px-4 pt-2 sm:px-7">
            <AnimatePresence mode="wait">
              <motion.p
                key={chapter.title}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="max-w-3xl text-sm leading-snug text-white/80 sm:text-base"
              >
                <span className="mr-2 font-semibold text-white">
                  {chapter.title}.
                </span>
                {chapter.caption}
              </motion.p>
            </AnimatePresence>
          </div>

          {/* Stage */}
          <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 p-3 sm:p-5 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] md:gap-5">
            {/* Phone */}
            <div className="flex min-h-0 items-center justify-center">
              <div className="relative flex h-full max-h-[34rem] w-full max-w-[17rem] flex-col rounded-[2.2rem] border-[6px] border-[#1f3a36] bg-surface p-3 text-text shadow-[0_30px_60px_-30px_black] sm:max-w-[19rem]">
                <div className="mx-auto mb-2 h-1.5 w-16 rounded-full bg-text/15" />
                <div className="flex items-center justify-between gap-2">
                  <div className="text-sm font-semibold">Fleksi bahu</div>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 text-xs",
                      offline ? "text-warning" : "text-muted",
                    )}
                  >
                    {offline ? (
                      <CloudOff size={14} aria-hidden />
                    ) : (
                      <Wifi size={14} aria-hidden />
                    )}
                    {offline ? "offline" : "online"}
                  </span>
                </div>
                <div className="mt-2">
                  <StatusPill tone={ui.tone} label={ui.label} />
                </div>
                <div className="mt-1 min-h-24 flex-1 overflow-hidden">
                  <AngleGauge
                    angleDeg={frame.angle}
                    limitDeg={DEMO_ENVELOPE.maxAngleDeg}
                    over={frame.over}
                    className="h-full"
                  />
                </div>
                <div className="flex items-end justify-between gap-2">
                  <Stat label="Repetisi" value={frame.reps} />
                  <div className="text-right font-mono text-xs text-muted">
                    {frame.angle === null ? "--" : `${frame.vel.toFixed(0)}°/s`}
                  </div>
                </div>
                <div className="mt-2 min-h-[3.25rem]">
                  <AnimatePresence mode="wait">
                    {frame.phase === "lost" ? (
                      <motion.div
                        key="lost"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="rounded-xl bg-text px-3 py-2 text-sm text-primary-fg"
                      >
                        Sensor berhenti. Latihan dijeda.
                      </motion.div>
                    ) : cue ? (
                      <motion.div
                        key={`c${cue.t}`}
                        initial={{ opacity: 0, scale: 0.96 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0 }}
                        className="rounded-xl bg-danger px-3 py-2 text-sm text-danger-fg"
                      >
                        “{cue.cue}”
                      </motion.div>
                    ) : frame.phase === "paused" ? (
                      <motion.div
                        key="p"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="flex min-h-12 items-center justify-center rounded-xl bg-primary text-base font-semibold text-primary-fg"
                      >
                        Lanjutkan
                      </motion.div>
                    ) : null}
                  </AnimatePresence>
                </div>
                <div className="mt-2 flex items-center justify-between border-t border-border pt-2 font-mono text-[0.65rem] text-muted">
                  <span>antrean offline: {queued.length}</span>
                  <span>{queued.length ? "menunggu" : "tersinkron"}</span>
                </div>
              </div>
            </div>

            {/* Dashboard */}
            <div className="hidden min-h-0 flex-col gap-3 overflow-hidden rounded-[1.4rem] bg-bg p-3 text-text md:flex sm:p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="font-mono text-[0.65rem] uppercase tracking-[0.12em] text-muted">
                    Dashboard terapis · Ruang Pantau
                  </div>
                  <div className="font-semibold">
                    Pasien contoh · Fleksi bahu
                  </div>
                </div>
                {offline ? (
                  <Badge tone="warning">HP offline</Badge>
                ) : (
                  <Badge tone="success">live</Badge>
                )}
              </div>
              <div className="grid min-h-0 flex-1 grid-cols-[8.5rem_1fr] gap-3">
                <div className="flex min-h-0 justify-center overflow-hidden rounded-xl border border-border bg-surface p-2 [&_figcaption]:hidden">
                  <BodyBuddy
                    size={150}
                    worst={worst}
                    segments={[
                      {
                        segment: "upper-arm",
                        side: "R",
                        angleDeg: offline ? null : frame.angle,
                        tone: worst.tone,
                      },
                    ]}
                  />
                </div>
                <div className="flex min-h-0 min-w-0 flex-col gap-2">
                  <div className="rounded-xl border border-border bg-surface p-2">
                    <LiveChart
                      points={chartPts}
                      limit={DEMO_ENVELOPE.maxAngleDeg}
                      height={96}
                      label="Grafik sudut live di dashboard"
                    />
                    <div className="mt-1 text-xs text-muted">{worst.label}</div>
                  </div>
                  <div className="min-h-0 flex-1 overflow-hidden">
                    <div className="mb-1.5 font-mono text-[0.65rem] uppercase tracking-[0.12em] text-muted">
                      Kejadian masuk
                    </div>
                    <ul className="space-y-1.5">
                      <AnimatePresence initial={false}>
                        {delivered
                          .slice(-3)
                          .reverse()
                          .map((e) => (
                            <motion.li
                              key={`${e.kind}${e.t}`}
                              layout
                              initial={{ opacity: 0, x: 16 }}
                              animate={{ opacity: 1, x: 0 }}
                              exit={{ opacity: 0 }}
                              className={cn(
                                "flex items-center justify-between gap-2 rounded-lg border px-3 py-1.5 text-sm",
                                e.kind === "breach"
                                  ? "border-danger/30 bg-danger-soft"
                                  : e.kind === "lost"
                                    ? "border-border bg-surface-2"
                                    : "border-success/30 bg-success-soft",
                              )}
                            >
                              <span className="min-w-0 truncate">
                                {e.kind === "done"
                                  ? `Ringkasan: ${run.summary.reps} rep, puncak ${run.summary.peakDeg}°, ${run.summary.breaches} lewat batas`
                                  : e.label}
                              </span>
                              <span className="shrink-0 font-mono text-xs text-muted">
                                {fmtTime(e.t)}
                              </span>
                            </motion.li>
                          ))}
                      </AnimatePresence>
                    </ul>
                  </div>
                </div>
              </div>
              {sessionDone && (
                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="text-xs text-muted"
                >
                  Kepatuhan (sesi selesai) dicatat terpisah dari sudut dan
                  kejadian. Tidak ada skor pemulihan.
                </motion.p>
              )}
            </div>

            {/* Phones: a one-line dashboard ticker instead of the full panel. */}
            <div className="flex items-center justify-between gap-2 rounded-xl bg-white/5 px-3 py-2 text-xs md:hidden">
              <span className="text-white/60">Dashboard</span>
              <span className="min-w-0 truncate text-white/90">
                {delivered.length
                  ? delivered[delivered.length - 1].label
                  : "menunggu data"}
              </span>
            </div>
          </div>

          {/* Transport */}
          <div className="border-t border-white/10 px-3 py-2.5 sm:px-6 sm:py-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                aria-label={playing ? "Jeda demo" : "Putar demo"}
                className="grid size-11 shrink-0 place-items-center rounded-full bg-white text-ink transition-transform active:scale-95"
              >
                {playing ? (
                  <Pause size={18} aria-hidden />
                ) : (
                  <Play size={18} aria-hidden className="translate-x-px" />
                )}
              </button>
              <div className="relative h-11 min-w-0 flex-1">
                <input
                  type="range"
                  min={0}
                  max={D}
                  step={50}
                  value={t}
                  onChange={(e) => {
                    setPlaying(false);
                    scrollToTime(Number(e.target.value));
                  }}
                  aria-label="Posisi demo"
                  className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
                />
                <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-white/15">
                  <div
                    className="absolute inset-y-0 rounded-full bg-white/10"
                    style={{
                      left: `${(NET_OFF.from / D) * 100}%`,
                      width: `${((NET_OFF.to - NET_OFF.from) / D) * 100}%`,
                    }}
                    title="internet putus"
                  />
                  <div
                    className="absolute inset-y-0 left-0 rounded-full bg-primary-soft"
                    style={{ width: `${(t / D) * 100}%` }}
                  />
                </div>
                {markers.map((e) => (
                  <span
                    key={`${e.kind}${e.t}`}
                    className={cn(
                      "pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full",
                      e.kind === "breach"
                        ? "size-3 bg-danger ring-2 ring-ink"
                        : e.kind === "lost"
                          ? "size-3 bg-warning-soft ring-2 ring-ink"
                          : e.kind === "rep"
                            ? "h-2.5 w-px bg-white/50"
                            : "size-1.5 bg-white/60",
                    )}
                    style={{ left: `${(e.t / D) * 100}%` }}
                  />
                ))}
                <span
                  className="pointer-events-none absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ink bg-white"
                  style={{ left: `${(t / D) * 100}%` }}
                />
              </div>
              <span className="shrink-0 font-mono text-xs tabular-nums text-white/70">
                {fmtTime(t)} / {fmtTime(D)}
              </span>
              <button
                type="button"
                onClick={() => scrollToTime(0, true)}
                aria-label="Ulang dari awal"
                className="hidden size-11 shrink-0 place-items-center rounded-full text-white/70 hover:bg-white/10 sm:grid"
              >
                <RotateCcw size={16} aria-hidden />
              </button>
            </div>
            <div className="no-scrollbar mt-1.5 flex gap-1.5 overflow-x-auto">
              {chapters.map((c) => (
                <button
                  key={c.title}
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    scrollToTime(c.at + 1, true);
                  }}
                  className={cn(
                    "shrink-0 rounded-full px-3 py-1 text-xs transition-colors",
                    c === chapter
                      ? "bg-white text-ink"
                      : "bg-white/5 text-white/60 hover:bg-white/10",
                  )}
                >
                  {c.title}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
