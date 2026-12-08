"use client";
// Non-blocking top-right queue for incoming patient "Minta bantuan" pings.
// Design goal (40+ outpatients): the therapist handles patient #1 calmly without getting blocked,
// frozen, or interrupted by subsequent pings. Additional patients queue underneath in FIFO order
// (deduplicated per patientId) inside a compact collapsible list, with a single gentle chime per
// new patient and a mute toggle.
// Rehat never judges medical urgency; it only relays that a patient pressed the help button.
import {
  ChevronDown,
  HandHelping,
  MessageCircle,
  Phone,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { spring } from "@/components/fx/springs";
import { Button } from "@/components/ui/Button";
import { playChime } from "@/lib/chime";
import { cn } from "@/lib/cn";
import type { HelpPing } from "./_lib/helpQueue";

function formatAgo(iso: string, now: number) {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 5) return "Baru saja";
  return s < 60 ? `${s} detik lalu` : `${Math.floor(s / 60)} menit lalu`;
}

function useNowTick(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [active]);
  return now;
}

export function HelpQueue({
  pings,
  onOpen,
  onDismiss,
}: {
  pings: readonly HelpPing[];
  onOpen: (ping: HelpPing, tab: "message" | "live") => void;
  onDismiss: (ping: HelpPing) => void;
}) {
  const reduce = useReducedMotion();
  const [muted, setMuted] = useState(false);
  const [showQueue, setShowQueue] = useState(false);
  const seenRequests = useRef<Set<string>>(new Set());
  const active = pings[0] ?? null;
  const waiting = pings.slice(1);
  const now = useNowTick(pings.length > 0);

  // Play a clear 3-tone chime when a new request arrives and tag OS notifications by patientId
  // so repeated taps from the same patient never stack OS alerts.
  useEffect(() => {
    let hasNew = false;
    for (const p of pings) {
      if (seenRequests.current.has(p.requestId)) continue;
      seenRequests.current.add(p.requestId);
      hasNew = true;
      if ("Notification" in window && Notification.permission === "granted") {
        try {
          new Notification(`${p.displayName} minta bantuan`, {
            body: "Buka Rehat buat lihat dan balas.",
            tag: `help-${p.patientId}`,
          });
        } catch {
          // Some browsers only allow notifications from a service worker.
        }
      }
    }
    if (hasNew && !muted) playChime(3);
  }, [pings, muted]);

  // Gentle 1-tone reminder every 25s while an active request is still unhandled (silenced by Mute).
  useEffect(() => {
    if (!active || muted) return;
    const t = setInterval(() => playChime(1), 25_000);
    return () => clearInterval(t);
  }, [active, muted]);

  // Flash browser tab title while queue is non-empty, restoring cleanly when cleared.
  useEffect(() => {
    if (!active) return;
    const base = document.title;
    let on = false;
    const label =
      pings.length > 1
        ? `BANTUAN (${pings.length}): ${active.displayName}`
        : `BANTUAN: ${active.displayName}`;
    const ttl = setInterval(() => {
      on = !on;
      document.title = on ? label : base;
    }, 1100);
    return () => {
      clearInterval(ttl);
      document.title = base;
    };
  }, [active, pings.length]);

  if (!active) return null;

  return (
    <aside
      aria-label="Antrean permintaan bantuan"
      aria-live="assertive"
      className="pointer-events-none fixed top-20 right-5 z-[65] flex w-[min(26rem,calc(100vw-2.5rem))] flex-col gap-3"
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div
          key={active.patientId}
          layout={!reduce}
          initial={
            reduce ? { opacity: 0 } : { opacity: 0, y: -16, scale: 0.94 }
          }
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, x: 32, scale: 0.96 }}
          transition={reduce ? { duration: 0.15 } : spring}
          className="pointer-events-auto overflow-hidden rounded-(--radius-card) border border-danger/35 bg-surface/98 ring-2 ring-danger/70 shadow-[0_20px_50px_-14px_rgb(180_35_24/0.38),0_4px_16px_-4px_rgb(20_32_29/0.16)] backdrop-blur-md"
        >
          <div className="h-1.5 w-full bg-danger" aria-hidden />

          <div className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-3.5">
                <span className="relative mt-0.5 flex size-11 shrink-0 items-center justify-center rounded-xl bg-danger text-danger-fg shadow-sm">
                  {!reduce && (
                    <span
                      aria-hidden
                      className="absolute inset-0 animate-ping rounded-xl bg-danger/35"
                    />
                  )}
                  <HandHelping size={20} className="relative" aria-hidden />
                </span>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wide text-danger uppercase">
                      <span
                        aria-hidden
                        className="size-2 rounded-full bg-danger"
                      />
                      Permintaan bantuan
                    </span>
                    {pings.length > 1 && (
                      <span className="rounded-full bg-danger-soft px-2 py-0.5 text-xs font-semibold text-danger tabular-nums">
                        1 dari {pings.length}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 truncate text-xl leading-tight font-bold text-text">
                    {active.displayName}
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  aria-label={muted ? "Nyalakan suara" : "Senyapkan suara"}
                  title={muted ? "Nyalakan suara" : "Senyapkan suara"}
                  className="flex size-9 cursor-pointer items-center justify-center rounded-(--radius-control) bg-surface-2/80 text-muted transition-colors hover:bg-surface-2 hover:text-text"
                >
                  {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
                </button>
                <button
                  type="button"
                  onClick={() => onDismiss(active)}
                  aria-label="Tutup notifikasi ini"
                  title="Tutup sementara (tetap tercatat di daftar pasien)"
                  className="flex size-9 cursor-pointer items-center justify-center rounded-(--radius-control) bg-surface-2/80 text-muted transition-colors hover:bg-surface-2 hover:text-text"
                >
                  <X size={17} />
                </button>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between gap-3 rounded-(--radius-control) border border-danger/20 bg-danger-soft/65 px-3.5 py-2.5 text-sm">
              <span className="text-text">Tekan tombol bantuan di HP</span>
              <span className="shrink-0 font-semibold text-danger tabular-nums">
                {formatAgo(active.at, now)}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <Button
                variant="danger"
                size="md"
                icon={MessageCircle}
                onClick={() => onOpen(active, "message")}
              >
                Buka & balas
              </Button>
              <Button
                variant="secondary"
                size="md"
                icon={Phone}
                onClick={() => onOpen(active, "live")}
              >
                Lihat live
              </Button>
            </div>

            <p className="mt-4 border-t border-border/60 pt-3 text-xs leading-relaxed text-muted">
              Kalau darurat medis, telepon 119. Rehat nggak menilai kondisi
              pasien.
            </p>
          </div>
        </motion.div>
      </AnimatePresence>

      {waiting.length > 0 && (
        <div className="pointer-events-auto overflow-hidden rounded-(--radius-card) border border-danger/35 bg-surface/98 shadow-(--shadow-card) backdrop-blur-md">
          <button
            type="button"
            onClick={() => setShowQueue((v) => !v)}
            aria-expanded={showQueue}
            className="flex w-full cursor-pointer items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors hover:bg-surface-2/60"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <motion.span
                key={waiting.length}
                initial={reduce ? false : { scale: 1.25 }}
                animate={{ scale: 1 }}
                transition={spring}
                className="shrink-0 rounded-full bg-danger px-2.5 py-0.5 text-xs font-bold text-danger-fg tabular-nums"
              >
                +{waiting.length}
              </motion.span>
              <span className="truncate text-sm font-semibold text-text">
                pasien lain menunggu
              </span>
            </div>
            <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-muted">
              {showQueue ? "Tutup" : "Lihat"}
              <ChevronDown
                size={16}
                aria-hidden
                className={cn(
                  "shrink-0 transition-transform duration-200",
                  showQueue && "rotate-180",
                )}
              />
            </span>
          </button>
          {showQueue && (
            <ul className="max-h-56 divide-y divide-border/60 overflow-y-auto border-t border-border/60">
              {waiting.map((p) => (
                <li
                  key={p.patientId}
                  className="flex items-center justify-between gap-3 px-5 py-3"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-text">
                      {p.displayName}
                    </div>
                    <div className="mt-0.5 text-xs text-muted tabular-nums">
                      {formatAgo(p.at, now)}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => onOpen(p, "message")}
                    >
                      Buka
                    </Button>
                    <button
                      type="button"
                      onClick={() => onDismiss(p)}
                      aria-label={`Tutup notifikasi ${p.displayName}`}
                      className="flex size-8 cursor-pointer items-center justify-center rounded-(--radius-control) text-muted transition-colors hover:bg-surface-2 hover:text-text"
                    >
                      <X size={15} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </aside>
  );
}

/** Small button that asks for browser notification permission (needs a user tap). */
export function NotifyPermission() {
  const [perm, setPerm] = useState<NotificationPermission | "none">("none");
  useEffect(() => {
    setPerm("Notification" in window ? Notification.permission : "none");
  }, []);
  if (perm !== "default") return null;
  return (
    <Button
      variant="secondary"
      size="sm"
      onClick={async () => setPerm(await Notification.requestPermission())}
    >
      Aktifkan notifikasi
    </Button>
  );
}
