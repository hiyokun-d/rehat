"use client";
// Extra live information on the patient's phone, under the big angle gauge, while exercising.
// Plain words, big numbers. Everything is the phone's own reading next to the limit the therapist
// set; nothing here judges how well the patient is doing (no scores, no advice).
import {
  BatteryLow,
  Gauge,
  Mountain,
  Timer,
  TriangleAlert,
  Wifi,
  WifiOff,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import type { BreachEvent } from "@/lib/rehab/envelope";

const mmss = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

export function LiveInfo({
  phase,
  velDegS,
  maxVelDegPerS,
  peakDeg,
  lastBreach,
  battery,
  nurse,
}: {
  phase: string;
  velDegS: number;
  maxVelDegPerS: number;
  peakDeg: number;
  lastBreach: BreachEvent | null;
  battery: { level: number; charging: boolean } | null;
  /** "watching" = a nurse has the dashboard open; "ready" = connected; "offline" = no link. */
  nurse: "watching" | "ready" | "offline" | null;
}) {
  // Active time: counts only while running (pauses excluded), resets on a new calibration.
  const [activeMs, setActiveMs] = useState(0);
  const [overCount, setOverCount] = useState(0);
  const prevPhase = useRef(phase);
  useEffect(() => {
    if (prevPhase.current === "calibrating" && phase === "running") {
      setActiveMs(0);
      setOverCount(0);
    }
    prevPhase.current = phase;
    if (phase !== "running") return;
    const t = setInterval(() => setActiveMs((v) => v + 1000), 1000);
    return () => clearInterval(t);
  }, [phase]);
  useEffect(() => {
    if (lastBreach) setOverCount((n) => n + 1);
  }, [lastBreach]);

  const running = phase === "running";
  const pct =
    maxVelDegPerS > 0 ? Math.min(100, (velDegS / maxVelDegPerS) * 100) : 0;
  const velTone = !running
    ? "muted"
    : velDegS > maxVelDegPerS
      ? "danger"
      : pct >= 85
        ? "warning"
        : "ok";
  const barColor = {
    ok: "var(--color-success)",
    warning: "var(--color-warning)",
    danger: "var(--color-danger)",
    muted: "var(--color-border)",
  }[velTone];

  return (
    <div className="mt-4 space-y-4">
      <div>
        <div className="flex items-baseline justify-between">
          <span className="flex items-center gap-1.5 text-base font-medium">
            <Gauge size={18} aria-hidden /> Kecepatan gerak
          </span>
          <span className="text-lg tabular-nums">
            <b className={cn(velTone === "danger" && "text-danger")}>
              {running ? Math.round(velDegS) : "–"}
            </b>
            <span className="text-muted"> / {maxVelDegPerS} °/s</span>
          </span>
        </div>
        <div className="mt-1.5 h-3 overflow-hidden rounded-full bg-surface-2">
          <motion.div
            className="h-full rounded-full"
            style={{ background: barColor }}
            initial={false}
            animate={{ width: `${running ? pct : 0}%` }}
            transition={{ type: "spring", stiffness: 260, damping: 30 }}
          />
        </div>
        <p className="mt-1 text-sm text-muted">
          {velTone === "danger"
            ? "Gerakan sedikit terlalu cepat dari batas terapis. Pelan-pelan ya."
            : "Batas kecepatan dari terapis."}
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Tile icon={Timer} label="Waktu aktif" value={mmss(activeMs)} />
        <Tile
          icon={Mountain}
          label="Sudut tertinggi"
          value={`${Math.round(peakDeg)}°`}
        />
        <Tile
          icon={TriangleAlert}
          label="Lewat batas"
          value={String(overCount)}
          danger={overCount > 0}
        />
      </div>

      <div className="flex flex-wrap gap-2 text-sm">
        {nurse && (
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-medium",
              nurse === "offline"
                ? "bg-warning-soft text-warning"
                : "bg-success-soft text-success",
            )}
          >
            {nurse === "offline" ? (
              <WifiOff size={15} aria-hidden />
            ) : (
              <Wifi size={15} aria-hidden />
            )}
            {nurse === "watching"
              ? "Terapis lagi lihat"
              : nurse === "ready"
                ? "Nyambung ke terapis"
                : "Offline · latihan tetap jalan"}
          </span>
        )}
        {battery && battery.level < 0.2 && !battery.charging && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-warning-soft px-3 py-1.5 font-medium text-warning">
            <BatteryLow size={15} aria-hidden /> Baterai{" "}
            {Math.round(battery.level * 100)}%
          </span>
        )}
      </div>
    </div>
  );
}

function Tile({
  icon: Icon,
  label,
  value,
  danger,
}: {
  icon: typeof Timer;
  label: string;
  value: string;
  danger?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl p-3",
        danger ? "bg-danger-soft text-danger" : "bg-surface-2",
      )}
    >
      <Icon size={16} className="opacity-70" aria-hidden />
      <div className="mt-1 text-2xl font-bold tabular-nums">{value}</div>
      <div className="text-xs leading-tight opacity-80">{label}</div>
    </div>
  );
}
