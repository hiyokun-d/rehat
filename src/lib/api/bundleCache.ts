// The program bundle the phone holds locally (cached in Dexie), and how its versioned safety
// envelope reaches a session. Limits are the therapist's: the phone never invents one. An
// exercise with no envelope in the cache keeps the local example limits and is labelled as such.
import type { BreachAction, SafetyEnvelope } from "@/lib/rehab/envelope";
import { repThresholdsFor } from "@/lib/rehab/reps";
import type { SessionConfig } from "@/lib/rehab/session";
import type { Bundle, BundleExercise } from "./client";

export interface BundleCache {
  /** The login this cache belongs to; another account never reads it. */
  userId: string;
  /** Cursor from the last response. Sent back as `?since=` for the next delta. */
  version: number;
  /** By exercise slug (kept for single-entry lookups and legacy caches). */
  exercises: Record<string, BundleExercise>;
  /** By planExerciseId so Left and Right of the same exercise never overwrite each other. */
  byId?: Record<string, BundleExercise>;
  fetchedAt: number;
}

/**
 * Folds a response into the cache. `full` (a since=0 pull) replaces everything, so an exercise the
 * therapist removed from the program disappears. A delta adds or replaces what changed and drops
 * the ids listed in `removed` (tombstones). Removals run after the upserts and match by id, so an
 * exercise deleted and re-added between two pulls keeps its new row.
 */
export function mergeBundle(
  prev: BundleCache | null,
  userId: string,
  bundle: Bundle,
  full: boolean,
  now = Date.now(),
): BundleCache {
  const keep = !full && prev && prev.userId === userId ? prev : null;
  const exercises = { ...(keep?.exercises ?? {}) };
  const byId: Record<string, BundleExercise> = { ...(keep?.byId ?? {}) };
  if (keep && !keep.byId) {
    for (const e of Object.values(keep.exercises)) byId[e.planExerciseId] = e;
  }
  for (const e of bundle.exercises) {
    exercises[e.exerciseSlug] = e;
    byId[e.planExerciseId] = e;
  }
  for (const id of bundle.removed ?? []) {
    delete byId[id];
    for (const [slug, e] of Object.entries(exercises)) {
      if (e.planExerciseId !== id) continue;
      const replacement = Object.values(byId).find(
        (x) => x.exerciseSlug === slug,
      );
      if (replacement) exercises[slug] = replacement;
      else delete exercises[slug];
    }
  }
  return {
    userId,
    version: Math.max(keep?.version ?? 0, bundle.version),
    exercises,
    byId,
    fetchedAt: now,
  };
}

/** All configured bundle exercises in display order, keeping Left and Right distinct. */
export function bundleItems(cache: BundleCache | null): BundleExercise[] {
  if (!cache) return [];
  const list = Object.values(cache.byId ?? cache.exercises);
  return [...list].sort(
    (a, b) =>
      a.position - b.position || (a.side ?? "").localeCompare(b.side ?? ""),
  );
}

/** Finds a cached exercise matching slug and (when given) target side. */
export function findBundleExercise(
  cache: BundleCache | null,
  exercise: string,
  side?: "LEFT" | "RIGHT",
): BundleExercise | null {
  if (!cache) return null;
  if (side) {
    const match = Object.values(cache.byId ?? cache.exercises).find(
      (e) => e.exerciseSlug === exercise && (e.side ?? "RIGHT") === side,
    );
    if (match) return match;
  }
  return cache.exercises[exercise] ?? null;
}

export interface VersionedEnvelope {
  version: number;
  envelope: SafetyEnvelope;
  onBreach: BreachAction;
  notifyCaregiver: boolean;
}

/** The therapist's current envelope for this exercise (and optional side), or null when none. */
export function envelopeFor(
  cache: BundleCache | null,
  exercise: string,
  side?: "LEFT" | "RIGHT",
): VersionedEnvelope | null {
  const e = findBundleExercise(cache, exercise, side)?.envelope;
  if (!e) return null;
  return {
    version: e.version,
    envelope: {
      maxAngleDeg: e.maxAngleDeg,
      maxVelDegPerS: e.maxVelDegPerS,
      debounceMs: e.debounceMs,
      pauseSeconds: e.pauseSeconds ?? undefined,
      ...(e.targetReps != null ? { targetReps: e.targetReps } : {}),
    },
    onBreach: e.onBreach ?? "CUE_ONLY",
    notifyCaregiver: e.notifyCaregiver ?? false,
  };
}

const sameEnvelope = (a: SafetyEnvelope, b: SafetyEnvelope) =>
  a.maxAngleDeg === b.maxAngleDeg &&
  a.maxVelDegPerS === b.maxVelDegPerS &&
  a.debounceMs === b.debounceMs &&
  (a.pauseSeconds ?? 0) === (b.pauseSeconds ?? 0) &&
  (a.targetReps ?? null) === (b.targetReps ?? null);

// Also compares the breach behavior and derived rep thresholds so low-ROM limits update reps
// once without triggering an effect loop on subsequent applyBundle calls.
const sameApplied = (config: SessionConfig, v: VersionedEnvelope) => {
  const reps = repThresholdsFor(v.envelope.maxAngleDeg);
  return (
    sameEnvelope(config.envelope, v.envelope) &&
    (config.onBreach ?? "CUE_ONLY") === v.onBreach &&
    (config.notifyCaregiver ?? false) === v.notifyCaregiver &&
    config.reps.upDeg === reps.upDeg &&
    config.reps.downDeg === reps.downDeg
  );
};

/** `config` with the cached envelope applied; the same object when nothing changes. */
export function applyBundle(
  config: SessionConfig,
  cache: BundleCache | null,
): SessionConfig {
  const v = envelopeFor(cache, config.exercise, config.side);
  if (!v || sameApplied(config, v)) return config;
  return {
    ...config,
    envelope: v.envelope,
    reps: repThresholdsFor(v.envelope.maxAngleDeg),
    onBreach: v.onBreach,
    notifyCaregiver: v.notifyCaregiver,
  };
}

/**
 * The envelope version a session can honestly claim: the cached one, but only when the limits and
 * breach behavior it ran with ARE that envelope. Limits set by hand or by a screen are not the
 * server's, so no claim (null) and the session stays local.
 */
export function claimedVersion(
  config: SessionConfig,
  cache: BundleCache | null,
): number | null {
  const v = envelopeFor(cache, config.exercise, config.side);
  return v && sameApplied(config, v) ? v.version : null;
}
