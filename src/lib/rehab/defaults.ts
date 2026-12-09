// CONTOH, bukan nilai klinis.
// Every number in this file is a placeholder so the prototype runs. None of them is a
// clinical threshold. In the real product the therapist sets limits per patient, per exercise.

import { SEGMENTS, type Segment } from "../live/placement";
import type { SafetyEnvelope } from "./envelope";
import type { RepConfig } from "./reps";

export type ExerciseId =
  | "shoulder-flexion"
  | "elbow-flexion"
  | "hand-tilt"
  | "thigh-raise"
  | "shank-raise"
  | "head-tilt";

export interface CatalogExerciseDef {
  slug: ExerciseId;
  name: string;
  placement: string;
  description: string;
  segment: Segment;
  experimental: boolean;
}

/**
 * 1-to-1 catalogue synced with PlacementPicker's 6 body segments.
 * Only shoulder-flexion (Upper arm) and elbow-flexion (Forearm) are validated MVP exercises;
 * the remaining 4 segments stay marked experimental until validated (AGENTS.md).
 */
export const EXERCISE_CATALOG: readonly CatalogExerciseDef[] = [
  {
    slug: "shoulder-flexion",
    name: "Upper arm",
    placement:
      "HP di sisi luar lengan atas, layar menghadap keluar, bagian atas HP ke arah bahu.",
    description:
      "Angkat lengan (fleksi bahu) · posisi Upper arm (MVP tervalidasi).",
    segment: "upper-arm",
    experimental: false,
  },
  {
    slug: "elbow-flexion",
    name: "Forearm",
    placement:
      "Lengan atas bersandar di meja. HP di lengan bawah, layar menghadap keluar.",
    description:
      "Tekuk siku di meja (fleksi siku) · posisi Forearm (MVP tervalidasi).",
    segment: "forearm",
    experimental: false,
  },
  {
    slug: "hand-tilt",
    name: "Hand",
    placement: "HP di punggung atau sisi luar tangan, layar menghadap keluar.",
    description: "Gerak tangan (batas tetap dari terapis).",
    segment: "hand",
    experimental: true,
  },
  {
    slug: "thigh-raise",
    name: "Upper leg",
    placement: "HP di sisi depan atau luar paha, layar menghadap keluar.",
    description: "Angkat paha (batas tetap dari terapis).",
    segment: "thigh",
    experimental: true,
  },
  {
    slug: "shank-raise",
    name: "Lower leg",
    placement: "HP di sisi depan atau luar betis, layar menghadap keluar.",
    description: "Gerak betis (batas tetap dari terapis).",
    segment: "shank",
    experimental: true,
  },
  {
    slug: "head-tilt",
    name: "Kepala",
    placement: "HP di dahi atau pelipis, mulai dari posisi kepala netral.",
    description: "Kemiringan kepala (batas tetap dari terapis).",
    segment: "head",
    experimental: true,
  },
];

export const EXERCISES = Object.fromEntries(
  EXERCISE_CATALOG.map((x) => [
    x.slug,
    { name: x.name, placement: x.placement },
  ]),
) as Record<ExerciseId, { name: string; placement: string }>;

const SEGMENT_BY_EXERCISE = Object.fromEntries(
  EXERCISE_CATALOG.map((x) => [x.slug, x.segment]),
) as Record<ExerciseId, Segment>;

const EXERCISE_BY_SEGMENT = Object.fromEntries(
  EXERCISE_CATALOG.map((x) => [x.segment, x.slug]),
) as Record<Segment, ExerciseId>;

export function exerciseSegment(ex: string): Segment {
  return (SEGMENT_BY_EXERCISE as Record<string, Segment>)[ex] ?? "upper-arm";
}

export function segmentExercise(seg: Segment): ExerciseId {
  return EXERCISE_BY_SEGMENT[seg];
}

const RETIRED_EXERCISE_NAMES: Record<string, string> = {
  "trunk-tilt": "Dada",
  "foot-tilt": "Kaki",
};

/** Safe display name lookup that tolerates retired slugs in older local/DB records. */
export function exerciseName(slug: string): string {
  return (
    (EXERCISES as Record<string, { name: string }>)[slug]?.name ??
    RETIRED_EXERCISE_NAMES[slug] ??
    slug
  );
}

/** Appends Kiri/Kanan for non-axial limbs so bilateral plans stay distinct. */
export function exerciseSideLabel(
  ex: { name: string; slug: string },
  side?: "LEFT" | "RIGHT" | null,
): string {
  if (
    !side ||
    ex.slug === "trunk-tilt" ||
    SEGMENTS[exerciseSegment(ex.slug)]?.axial
  )
    return ex.name;
  return `${ex.name} · ${side === "LEFT" ? "Kiri" : "Kanan"}`;
}

export const EXAMPLE_ENVELOPE: SafetyEnvelope = {
  maxAngleDeg: 90,
  maxVelDegPerS: 120,
  debounceMs: 300,
  pauseSeconds: 10,
};

export const EXAMPLE_REPS: RepConfig = { upDeg: 30, downDeg: 10 };

/**
 * Calibration = 3 s "steady streak". A human arm is never perfectly still, so we do not ask for
 * zero motion; we ask that the gravity direction stays within a few degrees (that is what sets
 * the zero point). Tuned by testing, not from literature.
 */
export const CALIBRATION_MS = 3000;
/** 95% of samples must lie within this angle of the streak's mean gravity direction. */
export const CALIBRATION_MAX_SPREAD_DEG = 5;
/** A single sample this far off is a real movement: restart the streak instead of failing. */
export const CALIBRATION_RESET_DEG = 10;
/** Give up (and tell the user) if no steady streak happens within this time. */
export const CALIBRATION_TIMEOUT_MS = 10_000;

/** Minimum gap between two spoken cues, so the phone does not talk non-stop. Tuned by testing. */
export const CUE_GAP_MS = 2500;
