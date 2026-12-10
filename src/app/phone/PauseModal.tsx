"use client";
import {
  CheckCircle2,
  Crosshair,
  OctagonAlert,
  OctagonX,
  PauseCircle,
  RotateCcw,
  Square,
  WifiOff,
  X,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { type ReactNode, useEffect, useId } from "react";
import { spring } from "@/components/fx/springs";
import { Button } from "@/components/ui/Button";
import { CUES } from "@/lib/rehab/cues";
import type { BreachEvent } from "@/lib/rehab/envelope";
import type { PauseReason } from "@/lib/rehab/session";

function ModalFrame({
  open,
  modalKey,
  titleId,
  borderClass,
  onBackdropClose,
  children,
}: {
  open: boolean;
  modalKey: string;
  titleId: string;
  borderClass: string;
  onBackdropClose?: () => void;
  children: ReactNode;
}) {
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!open || !onBackdropClose) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onBackdropClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onBackdropClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key={modalKey}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          onClick={
            onBackdropClose
              ? (e) => {
                  if (e.target === e.currentTarget) onBackdropClose();
                }
              : undefined
          }
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/55 p-4 backdrop-blur-xs"
        >
          <motion.div
            initial={
              reduce ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: 12 }
            }
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
            transition={reduce ? { duration: 0.14 } : spring}
            className={`max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-(--radius-card) border ${borderClass} bg-surface p-5 shadow-2xl`}
          >
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function PauseModal({
  open,
  reason,
  sensorOk,
  breach,
  onResume,
  onRecalibrate,
  onStop,
  onStopSick,
  onCancelAlarm,
}: {
  open: boolean;
  reason: PauseReason | null | undefined;
  sensorOk: boolean;
  breach: BreachEvent | null;
  onResume: () => void;
  onRecalibrate: () => void;
  onStop: () => void;
  onStopSick: () => void;
  onCancelAlarm: () => void;
}) {
  const titleId = useId();
  const isBreach = reason === "breach";
  const isRemote = reason === "remote";

  const title = isBreach
    ? breach
      ? `${CUES[breach.kind]} Latihan dijeda.`
      : "Gerakan lewat batas, latihan dijeda"
    : isRemote
      ? "Latihan dijeda sementara"
      : "Sensor putus, latihan dijeda";

  const Icon = isBreach ? OctagonAlert : isRemote ? PauseCircle : WifiOff;
  const iconTone = isRemote
    ? "bg-warning-soft text-warning"
    : "bg-danger-soft text-danger";

  return (
    <ModalFrame
      open={open}
      modalKey="pause-modal"
      titleId={titleId}
      borderClass="border-danger/35"
    >
      <div className="flex items-start gap-3">
        <span
          className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${iconTone}`}
        >
          <Icon size={22} aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 id={titleId} className="text-lg font-bold leading-snug text-text">
            {title}
          </h2>
          {isBreach ? (
            <p className="mt-1 text-base text-muted">
              {breach
                ? `${breach.kind === "angle" ? "Sudut" : "Kecepatan"} ${breach.value.toFixed(0)}${breach.kind === "angle" ? "°" : "°/s"} melewati batas ${breach.limit}${breach.kind === "angle" ? "°" : "°/s"} dari terapis. Turunin pelan, istirahat sebentar.`
                : "Gerakan melewati batas dari terapis. Turunin pelan dan istirahat sebentar."}
            </p>
          ) : isRemote ? (
            <p className="mt-1 text-base text-muted">
              Latihan dijeda dari layar terapis. Tekan Lanjutkan kalau sudah
              siap lagi.
            </p>
          ) : (
            <p className="mt-1 text-base text-muted">
              Nggak terpantau = nggak aman. Pastikan layar nyala dan halaman ini
              kebuka, lalu lanjut.
            </p>
          )}
        </div>
      </div>

      <div className="mt-5 flex flex-col gap-2.5">
        <Button
          size="xl"
          stable
          icon={RotateCcw}
          onClick={onResume}
          disabled={!sensorOk}
          className="w-full"
        >
          Lanjutkan
        </Button>
        {isBreach && breach && (
          <Button
            variant="secondary"
            stable
            onClick={onCancelAlarm}
            className="min-h-12 w-full"
          >
            Batal (alarm keliru)
          </Button>
        )}
        <Button
          variant="secondary"
          stable
          className="min-h-12 w-full"
          icon={Crosshair}
          onClick={onRecalibrate}
          disabled={!sensorOk}
        >
          Kalibrasi ulang
        </Button>
        <Button
          size="xl"
          variant="secondary"
          stable
          icon={Square}
          onClick={onStop}
          className="w-full"
        >
          Selesai dan simpan
        </Button>
        <Button
          size="xl"
          variant="danger"
          stable
          icon={OctagonX}
          onClick={onStopSick}
          className="w-full"
        >
          Berhenti, nyeri
        </Button>
      </div>
    </ModalFrame>
  );
}

export function TargetDoneModal({
  open,
  targetReps,
  reps,
  maxAngleDeg,
  syncText,
  onClose,
}: {
  open: boolean;
  targetReps: number;
  reps: number;
  maxAngleDeg: number;
  syncText: string;
  onClose: () => void;
}) {
  const titleId = useId();
  return (
    <ModalFrame
      open={open}
      modalKey="target-done-modal"
      titleId={titleId}
      borderClass="border-success/40"
      onBackdropClose={onClose}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-success-soft text-success">
            <CheckCircle2 size={22} aria-hidden />
          </span>
          <div className="min-w-0">
            <h2
              id={titleId}
              className="text-lg font-bold leading-snug text-text"
            >
              Target {targetReps} repetisi tercapai!
            </h2>
            <p className="text-xs text-muted">Sesi selesai &amp; tersimpan</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup"
          className="inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-text"
        >
          <X size={18} aria-hidden />
        </button>
      </div>

      <div className="mt-4 rounded-xl bg-surface-2 p-3.5 text-base tabular-nums">
        <p className="font-semibold text-text">
          {reps} repetisi · sudut puncak {maxAngleDeg.toFixed(0)}°
        </p>
        <p className="mt-1 text-sm text-muted">{syncText}</p>
      </div>

      <div className="mt-5">
        <Button size="xl" stable onClick={onClose} className="w-full">
          Oke
        </Button>
      </div>
    </ModalFrame>
  );
}
