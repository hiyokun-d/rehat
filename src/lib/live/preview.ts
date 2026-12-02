// Rough tilt for the little figure BEFORE an exercise is running.
//
// The real segment angle (src/lib/rehab/angle.ts) is measured from the pose saved at calibration,
// and only while the exercise runs. Before that the figure would stand still even while the
// patient moves the phone. For a live preview we use the angle between gravity and the phone's
// long axis (y): a phone strapped lengthwise on a hanging limb reads ~0°, raised horizontal ~90°.
// It assumes the lengthwise strap, so it is ONLY for the drawing, never for limits, reps, alerts
// or anything stored. Accelerometer only: angles, never positions (AGENTS.md).
import { type Placement, SEGMENTS } from "@/lib/live/placement";
import {
  EXERCISES,
  type ExerciseId,
  exerciseSegment,
} from "@/lib/rehab/defaults";
import type { Sample } from "@/lib/sensor/types";

export function previewTiltDeg(s: Sample | null | undefined): number | null {
  if (!s) return null;
  const n = Math.hypot(s.ax, s.ay, s.az);
  // Free fall / bad reading: no gravity direction to compare with.
  if (!Number.isFinite(n) || n < 3) return null;
  const c = Math.min(1, Math.abs(s.ay) / n);
  return (Math.acos(c) * 180) / Math.PI;
}

/** Angle to draw for one phone: measured while exercising, preview otherwise. */
export function drawAngle(st: {
  phase: string;
  angleDeg: number;
  latest: Sample | null;
}): { deg: number | null; preview: boolean } {
  if (st.phase === "running" || st.phase === "paused")
    return { deg: st.angleDeg, preview: false };
  return { deg: previewTiltDeg(st.latest), preview: true };
}

/**
 * Where to draw a phone whose patient never picked a body part: the placement the exercise
 * itself prescribes (AGENTS.md MVP: shoulder flexion = phone on the outer upper arm; elbow
 * flexion = phone on the forearm). Right side by default. Drawing only.
 */
export function exercisePlacement(
  ex: ExerciseId | string | undefined,
): Placement | null {
  if (!ex || !(ex in EXERCISES)) return null;
  const segment = exerciseSegment(ex);
  return { segment, side: SEGMENTS[segment].axial ? "C" : "R" };
}
