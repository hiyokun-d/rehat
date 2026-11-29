// Landing-page simulation: a scripted, SYNTHETIC home session run through the REAL edge pipeline
// (src/lib/rehab: calibrate -> TiltFilter -> RepCounter -> EnvelopeChecker). Nothing here is a
// measurement of a person. What is real is the code path: the same functions the phone runs.
//
// Why simulate instead of a video file: a recorded clip cannot be scrubbed against changing
// limits, and it would quietly drift from the code. A simulation rebuilt from the pipeline is
// always exactly what the app does, and the envelope playground can re-run it with new limits.
//
// Movement shape: each rep follows a minimum-jerk profile, s(τ) = 10τ³ − 15τ⁴ + 6τ⁵
// (Flash & Hogan, J Neurosci 5(7):1688–1703, 1985). That paper models smooth HAND paths in
// space; we borrow the same profile for the segment angle as a plausible smooth movement for
// a demo. It is an illustration choice, not a claim about how stroke patients move.
import { calibrate, TiltFilter } from "../rehab/angle";
import { CUES } from "../rehab/cues";
import { EXAMPLE_ENVELOPE, EXAMPLE_REPS } from "../rehab/defaults";
import {
  type BreachAction,
  type BreachKind,
  EnvelopeChecker,
  type SafetyEnvelope,
} from "../rehab/envelope";
import { RepCounter } from "../rehab/reps";
import { repSparc } from "../rehab/sparc";
import { LOST_AFTER_MS, type Sample } from "../sensor/types";

export const G = 9.81; // m/s², standard gravity (what accelerationIncludingGravity reads at rest)

/** Minimum-jerk position s ∈ [0,1] and its derivative ds/dτ for τ ∈ [0,1]. */
export function minJerk(tau: number): { s: number; ds: number } {
  const t = Math.min(1, Math.max(0, tau));
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    s: 10 * t3 - 15 * t3 * t + 6 * t3 * t2,
    ds: 30 * t2 - 60 * t3 + 30 * t2 * t2,
  };
}

/**
 * What the phone reports for a segment tilted θ from its calibrated pose while rotating at ω.
 * Phone on the lateral side of the segment, top of the phone toward the proximal joint, screen
 * facing out: the segment rotates about the phone's z axis, so gravity turns in the phone's x-y
 * plane and gyro z reads the rate (same model as src/lib/sensor/synthetic.ts).
 */
export function phoneReading(thetaDeg: number, omegaDegS: number) {
  const th = (thetaDeg * Math.PI) / 180;
  return {
    ax: G * Math.sin(th),
    ay: G * Math.cos(th),
    az: 0,
    gx: 0,
    gy: 0,
    gz: omegaDegS,
  };
}

export type DemoExercise = "shoulder-flexion" | "elbow-flexion";

/**
 * Phone reading for the two strap positions drawn in the 3D explainer, derived from the phone's
 * real orientation in each pose (screen facing out, top of the phone toward the proximal joint):
 * - shoulder: phone y = up the arm, so at rest gravity reads on +y; lifting turns it toward −x.
 * - elbow (upper arm on the table): phone y points back along the flat forearm, so at rest the
 *   reading sits on −x and moves toward −y as the forearm rises.
 * The numbers per axis differ completely, yet θ = arccos(ĝ·ĝ₀) is the same: that is why the
 * pipeline does not care how the phone is strapped. The rotation is about phone z in both.
 */
export function phoneReadingFor(
  ex: DemoExercise,
  thetaDeg: number,
  omegaDegS: number,
) {
  const base = ex === "shoulder-flexion" ? 0 : -90;
  const a = ((base - thetaDeg) * Math.PI) / 180;
  return {
    ax: G * Math.sin(a),
    ay: G * Math.cos(a),
    az: 0,
    gx: 0,
    gy: 0,
    gz: -omegaDegS,
  };
}

// ---------- the script: what the (synthetic) patient does ----------

interface RepScript {
  kind: "rep";
  peak: number; // degrees
  riseMs: number;
  holdMs: number;
  fallMs: number;
  restMs: number;
}
type Beat =
  | RepScript
  | { kind: "still"; ms: number }
  | { kind: "screen-off"; ms: number }; // sensor stops: no samples at all

/** Illustrative peaks. They are chosen to cross the EXAMPLE limits, not taken from a patient. */
export const DEMO_SCRIPT: readonly Beat[] = [
  { kind: "still", ms: 3400 }, // calibration window
  {
    kind: "rep",
    peak: 58,
    riseMs: 1300,
    holdMs: 300,
    fallMs: 1300,
    restMs: 400,
  },
  {
    kind: "rep",
    peak: 74,
    riseMs: 1300,
    holdMs: 300,
    fallMs: 1300,
    restMs: 400,
  },
  {
    kind: "rep",
    peak: 84,
    riseMs: 1400,
    holdMs: 300,
    fallMs: 1400,
    restMs: 400,
  },
  // goes over the example angle limit and stays there long enough to pass the debounce
  {
    kind: "rep",
    peak: 104,
    riseMs: 1800,
    holdMs: 700,
    fallMs: 1800,
    restMs: 2200,
  },
  {
    kind: "rep",
    peak: 78,
    riseMs: 1300,
    holdMs: 300,
    fallMs: 1300,
    restMs: 400,
  },
  // a fast rep: peak minimum-jerk speed = 1.875 · 85° / 0.9 s ≈ 177°/s; it stays over the example 120°/s for ~380 ms, longer than the 300 ms debounce
  {
    kind: "rep",
    peak: 85,
    riseMs: 900,
    holdMs: 200,
    fallMs: 1400,
    restMs: 2200,
  },
  { kind: "screen-off", ms: 1400 }, // e.g. the screen locks: the app must pause, not guess
  { kind: "still", ms: 2600 },
  {
    kind: "rep",
    peak: 80,
    riseMs: 1300,
    holdMs: 300,
    fallMs: 1300,
    restMs: 900,
  },
];

/** Deterministic PRNG (Park–Miller) so the demo is identical on every load and in tests. */
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647 - 0.5;
  };
}

export interface TruthPoint {
  t: number;
  angle: number; // true angle the script drives (deg)
  omega: number; // true angular speed (deg/s)
}

export interface Synth {
  samples: Sample[];
  truth: TruthPoint[];
  gaps: { from: number; to: number }[]; // screen-off windows (no samples)
  durationMs: number;
}

/**
 * Turns the script into phone samples. Sample interval jitters around 1000/60 ms because real
 * phones do not deliver a fixed rate (AGENTS.md: measure it, never assume 50 Hz).
 */
export function synthesize(
  script: readonly Beat[] = DEMO_SCRIPT,
  seed = 7,
): Synth {
  const rand = rng(seed);
  const samples: Sample[] = [];
  const truth: TruthPoint[] = [];
  const gaps: Synth["gaps"] = [];
  let t = 0;
  const push = (angle: number, omega: number) => {
    const r = phoneReading(angle, omega);
    truth.push({ t, angle, omega });
    samples.push({
      t,
      ax: r.ax + 0.06 * rand(),
      ay: r.ay + 0.06 * rand(),
      az: 0.06 * rand(),
      gx: 0.3 * rand(),
      gy: 0.3 * rand(),
      gz: r.gz + 0.3 * rand(),
    });
    t += 1000 / 60 + 3 * rand();
  };
  for (const b of script) {
    if (b.kind === "still") {
      const end = t + b.ms;
      while (t < end) push(0.4 * rand(), 0);
    } else if (b.kind === "screen-off") {
      gaps.push({ from: t, to: t + b.ms });
      t += b.ms;
    } else {
      const segs: [number, number, number][] = [
        [b.riseMs, 0, b.peak],
        [b.holdMs, b.peak, b.peak],
        [b.fallMs, b.peak, 0],
        [b.restMs, 0, 0],
      ];
      for (const [ms, a0, a1] of segs) {
        const t0 = t;
        while (t < t0 + ms) {
          const { s, ds } = minJerk((t - t0) / ms);
          push(a0 + (a1 - a0) * s, ((a1 - a0) * ds * 1000) / ms);
        }
      }
    }
  }
  return { samples, truth, gaps, durationMs: t };
}

// ---------- the pipeline run ----------

export type SimPhase = "calibrating" | "running" | "paused" | "lost" | "done";

export type SimEventKind =
  | "calibrated"
  | "rep"
  | "breach"
  | "lost"
  | "resumed"
  | "done";

export interface SimEvent {
  t: number;
  kind: SimEventKind;
  label: string;
  breachKind?: BreachKind;
  value?: number;
  limit?: number;
  cue?: string;
}

export interface SimFrame {
  t: number;
  angle: number | null; // pipeline output; null while not monitored
  truth: number;
  vel: number;
  reps: number;
  phase: SimPhase;
  over: boolean; // above a limit right now (before debounce)
  sample: Sample | null;
}

export interface SimRun {
  frames: SimFrame[];
  events: SimEvent[];
  durationMs: number;
  summary: {
    reps: number;
    peakDeg: number;
    breaches: number;
    angleBreaches: number;
    velocityBreaches: number;
    lost: number;
    sparc: (number | null)[];
    meanIntervalMs: number;
  };
}

/** Pause length before the (synthetic) patient taps "Lanjutkan". A demo value, not a rule. */
export const DEMO_RESUME_MS = 1800;

export function runPipeline(
  synth: Synth,
  env: SafetyEnvelope = EXAMPLE_ENVELOPE,
  onBreach: BreachAction = "CUE_AND_PAUSE",
): SimRun {
  const { samples, truth } = synth;
  const frames: SimFrame[] = [];
  const events: SimEvent[] = [];
  const calibWindow = samples.filter((s) => s.t < 3000);
  const cal = calibrate(calibWindow);
  const g0 = cal.ok ? cal.g0 : { x: 0, y: 1, z: 0 };
  const filter = new TiltFilter(g0);
  const reps = new RepCounter(EXAMPLE_REPS);
  const checker = new EnvelopeChecker(env);
  let phase: SimPhase = "calibrating";
  let pausedAt = -1;
  let peak = 0;
  let lost = 0;
  let repPts: [number, number][] = [];
  const sparcs: (number | null)[] = [];
  let prevT: number | null = null;
  let lastAngle = 0;

  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    const tr = truth[i];

    // Watchdog: no sample for longer than LOST_AFTER_MS = not monitored -> pause.
    if (prevT !== null && s.t - prevT > LOST_AFTER_MS) {
      const lostAt = prevT + LOST_AFTER_MS;
      lost++;
      events.push({
        t: lostAt,
        kind: "lost",
        label: "Sensor berhenti: latihan dijeda",
      });
      for (let tt = prevT + 1000 / 60; tt < s.t; tt += 1000 / 60) {
        frames.push({
          t: tt,
          angle: null,
          truth: tr.angle,
          vel: 0,
          reps: reps.count,
          phase: tt >= lostAt ? "lost" : phase,
          over: false,
          sample: null,
        });
      }
      phase = "paused";
      pausedAt = s.t;
    }
    prevT = s.t;

    const out = filter.update(s);
    if (phase === "calibrating" && s.t >= 3000) {
      phase = "running";
      events.push({
        t: s.t,
        kind: "calibrated",
        label: cal.ok
          ? `Kalibrasi selesai, sebaran ${cal.spreadDeg.toFixed(1)}°`
          : "Kalibrasi gagal",
      });
    }
    if (
      phase === "paused" &&
      s.t - pausedAt > DEMO_RESUME_MS &&
      out.angleDeg < 15
    ) {
      phase = "running";
      events.push({
        t: s.t,
        kind: "resumed",
        label: "Pasien menekan Lanjutkan",
      });
    }

    const monitoring = phase === "running";
    if (monitoring) {
      peak = Math.max(peak, out.angleDeg);
      if (out.angleDeg > EXAMPLE_REPS.downDeg) repPts.push([s.t, out.velDegS]);
      if (reps.update(out.angleDeg)) {
        sparcs.push(repSparc(repPts));
        repPts = [];
        events.push({ t: s.t, kind: "rep", label: `Repetisi ${reps.count}` });
      }
      const b = checker.update(s.t, out.angleDeg, out.velDegS);
      if (b) {
        events.push({
          t: s.t,
          kind: "breach",
          label:
            b.kind === "angle"
              ? `Lewat batas sudut: ${b.value.toFixed(0)}° > ${b.limit}°`
              : `Lewat batas kecepatan: ${b.value.toFixed(0)}°/s > ${b.limit}°/s`,
          breachKind: b.kind,
          value: b.value,
          limit: b.limit,
          cue: CUES[b.kind],
        });
        if (onBreach === "CUE_AND_PAUSE") {
          phase = "paused";
          pausedAt = s.t;
        }
      }
    }
    lastAngle = out.angleDeg;
    frames.push({
      t: s.t,
      angle: lastAngle,
      truth: tr.angle,
      vel: out.velDegS,
      reps: reps.count,
      phase,
      over:
        monitoring &&
        (out.angleDeg > env.maxAngleDeg || out.velDegS > env.maxVelDegPerS),
      sample: s,
    });
  }

  const end = synth.durationMs;
  events.push({
    t: end,
    kind: "done",
    label: "Sesi selesai, ringkasan tersimpan",
  });
  frames.push({ ...frames[frames.length - 1], t: end, phase: "done" });
  events.sort((a, b) => a.t - b.t);

  const breaches = events.filter((e) => e.kind === "breach");
  const n = samples.length;
  return {
    frames,
    events,
    durationMs: end,
    summary: {
      reps: reps.count,
      peakDeg: Math.round(peak),
      breaches: breaches.length,
      angleBreaches: breaches.filter((b) => b.breachKind === "angle").length,
      velocityBreaches: breaches.filter((b) => b.breachKind === "velocity")
        .length,
      lost,
      sparc: sparcs,
      meanIntervalMs:
        n > 1
          ? (samples[n - 1].t -
              samples[0].t -
              synth.gaps.reduce((a, g) => a + g.to - g.from, 0)) /
            (n - 1)
          : 0,
    },
  };
}

/** Last frame at or before t (binary search; frames are time-ordered). */
export function frameAt(run: SimRun, t: number): SimFrame {
  const f = run.frames;
  let lo = 0;
  let hi = f.length - 1;
  if (t <= f[0].t) return f[0];
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (f[mid].t <= t) lo = mid;
    else hi = mid - 1;
  }
  return f[lo];
}

/** Every frame up to t, thinned to roughly `maxPoints` for charts. */
export function framesUntil(run: SimRun, t: number, maxPoints = 600) {
  const out: SimFrame[] = [];
  const stride = Math.max(1, Math.floor(run.frames.length / maxPoints));
  for (let i = 0; i < run.frames.length; i += stride) {
    const fr = run.frames[i];
    if (fr.t > t) break;
    out.push(fr);
  }
  return out;
}

let cached: { synth: Synth; run: SimRun } | null = null;
/** The default demo session (example envelope, cue + pause), computed once per page load. */
export function demoSession() {
  if (!cached) {
    const synth = synthesize();
    cached = { synth, run: runPipeline(synth) };
  }
  return cached;
}
