// How each simulation phase is shown. Wording mirrors the phone app's own states.
import type { StatusTone } from "@/components/ui/StatusPill";
import type { SimEvent, SimFrame, SimRun } from "@/lib/landing/sim";

export const PHASE_UI: Record<
  SimFrame["phase"],
  { tone: StatusTone; label: string }
> = {
  calibrating: { tone: "busy", label: "Kalibrasi" },
  running: { tone: "ok", label: "Terpantau" },
  paused: { tone: "warn", label: "Dijeda" },
  lost: { tone: "danger", label: "Tidak terpantau" },
  done: { tone: "idle", label: "Selesai" },
};

/** Most recent event of the given kinds at or before t (for cue bubbles and toasts). */
export function lastEvent(
  run: SimRun,
  t: number,
  kinds: SimEvent["kind"][],
  withinMs = Number.POSITIVE_INFINITY,
): SimEvent | null {
  let found: SimEvent | null = null;
  for (const e of run.events) {
    if (e.t > t) break;
    if (kinds.includes(e.kind) && t - e.t <= withinMs) found = e;
  }
  return found;
}

export const fmtTime = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};
