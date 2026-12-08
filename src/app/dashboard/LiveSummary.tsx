"use client";
// Live summary for the patient Overview: replaces the connect-QR as soon as a patient phone is in
// the room (patient:<id>). Realtime: it re-renders on every phone "state" message the room
// receives (usePatientRoom), plus a 1 s tick so a phone that goes quiet turns "offline" without a
// new message. Summary only (condition, angle now, reps, breaches); the details live on the Live tab.
import { Activity, QrCode, Smartphone } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";
import { type CondTone, phoneCondition, STALE_MS } from "@/lib/live/condition";
import { placementLabel } from "@/lib/live/placement";
import type { LivePeer } from "@/lib/live/protocol";
import type { PhoneLive } from "./LivePanel";

const TONE: Record<CondTone, string> = {
  danger: "bg-danger-soft text-danger",
  warning: "bg-warning-soft text-warning",
  ok: "bg-success-soft text-success",
  info: "bg-primary-soft text-primary",
  muted: "bg-surface text-muted",
};

export function LiveSummary({
  peers,
  phones,
  onOpenLive,
  onShowQr,
}: {
  peers: LivePeer[];
  phones: Record<string, PhoneLive>;
  onOpenLive: () => void;
  /** Connect one more phone (e.g. upper arm + forearm). */
  onShowQr: () => void;
}) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const rows = peers
    .filter((p) => p.role === "phone")
    .map((p) => {
      const ph = phones[p.deviceId];
      const st = ph?.state ?? null;
      const cond = phoneCondition(
        {
          state: st,
          receivedAt: ph?.receivedAt ?? 0,
          lastBreachAt: ph?.breaches[0]?.at ?? null,
          hasPlacement: !!p.placement,
        },
        now,
      ).primary;
      const stale = !ph || now - ph.receivedAt > STALE_MS;
      return { p, ph, st, cond, stale };
    });
  const reps = rows.reduce((a, r) => a + (r.st?.reps ?? 0), 0);
  const breaches = rows.reduce((a, r) => a + (r.ph?.breaches.length ?? 0), 0);
  const peak = Math.max(0, ...rows.map((r) => r.st?.maxAngleDeg ?? 0));
  const running = rows.some((r) => r.st?.phase === "running" && !r.stale);

  return (
    <div className="rounded-2xl bg-surface-2 p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 font-semibold">
          <span className="relative flex size-2.5">
            {running && (
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60" />
            )}
            <span
              className={cn(
                "relative inline-flex size-2.5 rounded-full",
                running ? "bg-success" : "bg-muted",
              )}
            />
          </span>
          Live · {rows.length} HP tersambung
        </span>
        <button
          type="button"
          onClick={onOpenLive}
          className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-sm font-semibold text-primary hover:bg-primary-soft"
        >
          <Activity size={15} aria-hidden /> Detail
        </button>
      </div>

      <ul className="mt-3 space-y-2">
        {rows.map(({ p, st, cond, stale }) => (
          <li
            key={p.deviceId}
            className="flex items-center gap-3 rounded-xl bg-surface p-3"
          >
            <Smartphone size={18} className="shrink-0 text-muted" aria-hidden />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium">
                {p.placement ? placementLabel(p.placement) : p.label}
              </div>
              <span
                className={cn(
                  "mt-0.5 inline-block rounded-full px-2 py-0.5 text-xs font-semibold",
                  TONE[cond.tone],
                )}
              >
                {cond.label}
              </span>
            </div>
            <div className="text-right">
              <div className="text-2xl font-bold tabular-nums leading-none">
                {st && !stale ? `${Math.round(st.angleDeg)}°` : "–"}
              </div>
              <div className="text-xs text-muted">sudut sekarang</div>
            </div>
          </li>
        ))}
      </ul>

      <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
        <div>
          <dt className="text-xs text-muted">Repetisi</dt>
          <dd className="text-xl font-bold tabular-nums">{reps}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Lewat batas</dt>
          <dd
            className={cn(
              "text-xl font-bold tabular-nums",
              breaches > 0 && "text-warning",
            )}
          >
            {breaches}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Sudut tertinggi</dt>
          <dd className="text-xl font-bold tabular-nums">
            {Math.round(peak)}°
          </dd>
        </div>
      </dl>

      <button
        type="button"
        onClick={onShowQr}
        className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-text"
      >
        <QrCode size={15} aria-hidden /> Sambungkan HP lain
      </button>
    </div>
  );
}
