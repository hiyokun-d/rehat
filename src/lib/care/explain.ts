// Plain-language translation for the caregiver (pendamping) view. The reader is a family member
// with zero medical background, so every number is turned into (1) a zone with a colour and
// (2) one short sentence. Pure functions: the UI and the tests use exactly the same wording.
//
// Rules this file keeps (AGENTS.md):
// - "Over the limit" is always "lewat batas dari terapis", never the app judging safety.
// - The 85% "near" line is the same display-only line as src/lib/live/condition.ts
//   (NEAR_FRACTION). It is a colour cue, not a clinical threshold.
// - Done / skipped / postponed is a log, never a progress or recovery score.
import { NEAR_FRACTION } from "@/lib/live/condition";
import {
  EXERCISES,
  type ExerciseId,
  exerciseSideLabel,
} from "@/lib/rehab/defaults";

export type Zone = "rest" | "ok" | "near" | "over" | "none";

/** Below this share of the limit we call it "rest / barely moving". Display only. */
const REST_FRACTION = 0.15;

export function zoneOf(
  value: number | null | undefined,
  limit: number | null | undefined,
): Zone {
  if (value == null || !limit || limit <= 0 || !Number.isFinite(value))
    return "none";
  const r = value / limit;
  if (r > 1) return "over";
  if (r >= NEAR_FRACTION) return "near";
  if (r < REST_FRACTION) return "rest";
  return "ok";
}

export const ZONE_TONE: Record<
  Zone,
  "success" | "warning" | "danger" | "neutral" | "primary"
> = {
  rest: "neutral",
  ok: "success",
  near: "warning",
  over: "danger",
  none: "neutral",
};

export const ZONE_LABEL: Record<Zone, string> = {
  rest: "Rest",
  ok: "Aman",
  near: "Dekat batas",
  over: "Lewat batas",
  none: "–",
};

/** One sentence for the arm angle right now / at its highest. */
export function angleSentence(
  value: number | null | undefined,
  limit: number | null | undefined,
): string {
  const z = zoneOf(value, limit);
  const v = value == null ? 0 : Math.round(value);
  const l = limit == null ? 0 : Math.round(limit);
  switch (z) {
    case "rest":
      return "Lengannya lagi turun / istirahat.";
    case "ok":
      return `Naik ${v}°, masih di zona hijau (batas terapis ${l}°). Good.`;
    case "near":
      return `Udah ${v}°, mepet batas ${l}°. Nggak apa-apa, tapi jangan dipaksa lebih tinggi.`;
    case "over":
      return `${v}°, lewat batas ${l}° dari terapis. HP-nya bakal kasih suara / jeda. Cek dia oke nggak.`;
    default:
      return "Belum ada data gerakan.";
  }
}

/** Speed in words. Caregivers do not think in °/s, they think "too fast / jerky". */
export function speedSentence(
  value: number | null | undefined,
  limit: number | null | undefined,
): string {
  const z = zoneOf(value, limit);
  if (z === "over")
    return "Kecepetan, lewat batas speed dari terapis. Ingetin buat pelan-pelan.";
  if (z === "near")
    return "Agak cepet. Masih oke, tapi lebih pelan lebih baik.";
  if (z === "none") return "Belum ada data speed.";
  return "Speed-nya pelan & santai. Perfect.";
}

/** Speed as a share of the limit, clamped for drawing a bar. */
export const shareOf = (
  value: number | null | undefined,
  limit: number | null | undefined,
) => (value == null || !limit ? 0 : Math.max(0, Math.min(1.25, value / limit)));

export type SessionStatus = "COMPLETED" | "CANNOT_DO" | "POSTPONED";

export const STATUS_WORD: Record<SessionStatus, string> = {
  COMPLETED: "Done",
  CANNOT_DO: "Nggak bisa",
  POSTPONED: "Ditunda",
};

/** Friendly name + where the phone sits, for the two MVP exercises. Falls back to the DB name. */
export function exerciseInfo(
  slug: string | undefined,
  name: string,
  side?: "LEFT" | "RIGHT" | null,
) {
  const base =
    slug === "shoulder-flexion"
      ? {
          title: "Upper arm",
          sub: "fleksi bahu",
          phone: "HP di lengan atas (sisi luar)",
          how: "Lengan lurus, diangkat pelan ke depan, terus turun lagi.",
        }
      : slug === "elbow-flexion"
        ? {
            title: "Forearm",
            sub: "tekuk siku di meja",
            phone: "HP di lengan bawah, lengan atas nempel di meja",
            how: "Siku diam di meja, lengan bawah ditekuk naik, terus turun lagi.",
          }
        : slug && slug in EXERCISES
          ? {
              title: EXERCISES[slug as ExerciseId].name,
              sub: "",
              phone: EXERCISES[slug as ExerciseId].placement,
              how: "",
            }
          : { title: name, sub: "", phone: "", how: "" };

  return {
    ...base,
    title: exerciseSideLabel({ name: base.title, slug: slug ?? "" }, side),
  };
}

export interface DaySession {
  status: SessionStatus;
  startedAt: string | Date;
  peakRatio: number | null;
  breaches: number;
}

export interface DayBucket {
  /** Local midnight of the day, ms. */
  day: number;
  done: number;
  cannot: number;
  postponed: number;
  breaches: number;
  /** Highest peak / limit of the day (0..), null when nothing was measured. */
  peakRatio: number | null;
}

const startOfDay = (t: number) => {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

/** Last `days` days (oldest first, today last), grouped by the phone's local day. */
export function dayBuckets(
  sessions: DaySession[],
  now: number,
  days = 7,
): DayBucket[] {
  const today = startOfDay(now);
  const out: DayBucket[] = [];
  for (let i = days - 1; i >= 0; i--) {
    // Step by calendar day, not 24 h, so a DST change cannot skip or repeat a day.
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    out.push({
      day: d.getTime(),
      done: 0,
      cannot: 0,
      postponed: 0,
      breaches: 0,
      peakRatio: null,
    });
  }
  const byDay = new Map(out.map((b) => [b.day, b]));
  for (const s of sessions) {
    const b = byDay.get(startOfDay(new Date(s.startedAt).getTime()));
    if (!b) continue;
    if (s.status === "COMPLETED") b.done++;
    else if (s.status === "CANNOT_DO") b.cannot++;
    else b.postponed++;
    b.breaches += s.breaches;
    if (s.peakRatio != null)
      b.peakRatio = Math.max(b.peakRatio ?? 0, s.peakRatio);
  }
  return out;
}

/** "Hari ini", "Kemarin", or a short weekday, for list headers. */
export function dayWord(t: number | string | Date, now: number): string {
  const d = startOfDay(new Date(t).getTime());
  const today = startOfDay(now);
  if (d === today) return "Hari ini";
  const y = new Date(today);
  y.setDate(y.getDate() - 1);
  if (d === y.getTime()) return "Kemarin";
  return new Date(d).toLocaleDateString("id-ID", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

export const minutes = (ms: number | null | undefined) =>
  ms == null
    ? "–"
    : ms < 60_000
      ? `${Math.max(1, Math.round(ms / 1000))} dtk`
      : `${Math.round(ms / 60_000)} mnt`;
