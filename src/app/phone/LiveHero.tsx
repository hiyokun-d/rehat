"use client";
// The top of the exercise screen (redesign, team 1 Dec 2026): the same stickman (BodyBuddy) and
// zone bar the caregiver and nurse see, so all three apps speak one visual language.
// - The arm segment the phone sits on follows the measured tilt live; the dashed ghost arm +
//   green wedge is the therapist's limit.
// - Big number + reps + one plain sentence. No gauge, no jargon.
// Drawing only: the real limit check runs in the session engine against the therapist's
// envelope (packages/shared logic), not here.
import { motion, useReducedMotionConfig } from "motion/react";
import { BodyBuddy } from "@/components/care/BodyBuddy";
import { ZoneBar } from "@/components/care/ZoneBar";
import { zoneOf } from "@/lib/care/explain";
import { cn } from "@/lib/cn";
import { CONDITIONS, type CondCode } from "@/lib/live/condition";
import type { Placement, Segment, Side } from "@/lib/live/placement";
import { type ExerciseId, exerciseSegment } from "@/lib/rehab/defaults";

type Phase = "idle" | "calibrating" | "running" | "paused";

const ZONE_TEXT = {
  rest: "text-fg",
  ok: "text-success",
  near: "text-warning",
  over: "text-danger",
  none: "text-muted",
} as const;

const BUBBLE: Record<Phase, string> = {
  idle: "Siap? Tap Start latihan",
  calibrating: "Diam bentar…",
  running: "Pelan-pelan aja",
  paused: "Istirahat dulu",
};

export function LiveHero({
  exercise,
  name,
  placement,
  phase,
  angleDeg,
  limitDeg,
  reps,
  targetReps,
  breach,
  calibration,
}: {
  exercise: ExerciseId;
  name: string;
  placement: Placement | null;
  phase: Phase;
  angleDeg: number;
  limitDeg: number;
  reps: number;
  targetReps?: number | null;
  breach: boolean;
  /** 0..1 while calibrating. */
  calibration: number;
}) {
  const reduce = useReducedMotionConfig();
  const live = phase === "running" || phase === "paused";
  // Which segment to draw: wherever the phone is placed (any body part from the picker), else
  // what the exercise measures. The therapist's limit (ghost arm) is only drawn when the phone
  // is on the segment that exercise measures; on another body part it would be meaningless.
  const exSeg: Segment = exerciseSegment(exercise);
  const segment: Segment = placement?.segment ?? exSeg;
  const side: Side = placement?.side ?? "R";
  const showLimit =
    segment === exSeg && (segment === "upper-arm" || segment === "forearm");
  const angle = live ? Math.max(0, angleDeg) : 0;
  const zone = breach ? "over" : live ? zoneOf(angle, limitDeg) : "none";

  const code: CondCode =
    phase === "calibrating"
      ? "calibrating"
      : phase === "paused"
        ? "paused"
        : !live
          ? "idle"
          : zone === "over"
            ? "breach"
            : zone === "near"
              ? "near-limit"
              : "running";
  const tone = CONDITIONS[code].tone;
  const bubble =
    zone === "over"
      ? "Stop, turunin pelan"
      : zone === "near"
        ? "Udah mepet batas"
        : BUBBLE[phase];

  return (
    <section
      className={cn(
        "overflow-hidden rounded-(--radius-card) border bg-surface shadow-(--shadow-card) transition-colors",
        zone === "over" ? "border-danger" : "border-border/60",
      )}
    >
      <div className="flex items-center justify-between gap-3 border-b border-border/60 px-4 py-3">
        <div className="min-w-0">
          <div className="text-xs font-semibold tracking-wide text-muted uppercase">
            Latihan sekarang
          </div>
          <h2 className="truncate text-xl font-bold">{name}</h2>
        </div>
        <div className="text-right">
          <div className="text-xs font-semibold tracking-wide text-muted uppercase">
            {targetReps != null ? "Reps / Target" : "Reps"}
          </div>
          <motion.div
            key={reps}
            initial={reduce ? false : { scale: 1.35 }}
            animate={{ scale: 1 }}
            className="text-3xl leading-none font-bold tabular-nums"
          >
            {reps}
            {targetReps != null && (
              <span className="text-lg font-semibold text-muted">
                {" "}
                / {targetReps}
              </span>
            )}
          </motion.div>
        </div>
      </div>

      <div className="px-2 pt-2">
        <BodyBuddy
          segments={[{ segment, side, angleDeg: live ? angle : null, tone }]}
          worst={{ code, ...CONDITIONS[code] }}
          ghosts={
            showLimit && (segment === "upper-arm" || segment === "forearm")
              ? [{ segment, side, limitDeg }]
              : []
          }
          size={190}
          bubble={bubble}
          caption={null}
          annotate
        />
      </div>
      <div className="flex items-baseline justify-center gap-3 px-4 pb-2">
        <div
          className={cn(
            "text-6xl leading-none font-bold tabular-nums transition-colors",
            ZONE_TEXT[zone],
          )}
          aria-live="off"
        >
          {live ? `${Math.round(angle)}°` : "–"}
        </div>
        <div className="text-sm text-muted">
          batas terapis <span className="font-semibold">{limitDeg}°</span>
        </div>
      </div>

      <div className="space-y-2 px-4 pb-4">
        {phase === "calibrating" ? (
          <div aria-live="polite">
            <p className="mb-2 text-base font-semibold">
              Tahan di posisi awal…
            </p>
            <div className="h-3 overflow-hidden rounded-full bg-surface-2">
              <motion.div
                className="h-full bg-primary"
                animate={{ width: `${calibration * 100}%` }}
              />
            </div>
          </div>
        ) : (
          <>
            <ZoneBar
              label="Tinggi lengan"
              value={live ? angle : null}
              limit={limitDeg}
            />
            <p className="text-base">
              {live
                ? patientSentence(zone, limitDeg)
                : "Garis merah = batas dari terapis kamu. Stickman-nya ikut gerak pas kamu latihan."}
            </p>
          </>
        )}
      </div>
    </section>
  );
}

/** Talking to the patient ("kamu"), not about them. */
function patientSentence(zone: ReturnType<typeof zoneOf>, limit: number) {
  switch (zone) {
    case "over":
      return `Lewat batas ${limit}° dari terapis. Turunin pelan-pelan, istirahat bentar.`;
    case "near":
      return `Udah mepet batas ${limit}°. Cukup segini, nggak usah dipaksa.`;
    case "rest":
      return "Lengan lagi turun. Angkat pelan-pelan kalau udah siap.";
    default:
      return "Mantap, masih di zona hijau. Gerak pelan & santai.";
  }
}
