"use client";
// A patient pressed "Minta bantuan" on their phone. This must be impossible to miss:
// - red pulsing frame around the whole screen + darkened backdrop,
// - a centred card with radar ripples, the patient's name and how long ago it came in,
// - a repeating two-tone sound and a flashing tab title (the nurse may be on another tab),
// - a system notification if the nurse allowed notifications.
// It never decides anything medical; it only says the patient asked for help. The nurse closes
// it by opening the patient or by "Tutup" (which keeps the help request open in the list).
// Reduced motion: no ripples / frame pulse, sound and title still work.
import { HandHelping, MessageCircle, Phone, X } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { playChime } from "@/lib/chime";
import type { HelpPing } from "./_lib/useOverview";

function useAgo(iso: string) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  return s < 60 ? `${s} detik lalu` : `${Math.floor(s / 60)} menit lalu`;
}

export function EmergencyOverlay({
  ping,
  onOpen,
  onClose,
}: {
  ping: HelpPing;
  onOpen: (tab: "message" | "live") => void;
  onClose: () => void;
}) {
  const reduce = useReducedMotion();
  const ago = useAgo(ping.at);

  // Sound every 4 s and a flashing title until handled.
  useEffect(() => {
    playChime(3);
    const snd = setInterval(() => playChime(2), 4000);
    const base = document.title;
    let on = false;
    const ttl = setInterval(() => {
      on = !on;
      document.title = on ? `BANTUAN: ${ping.displayName}` : base;
    }, 900);
    if ("Notification" in window && Notification.permission === "granted") {
      try {
        new Notification(`${ping.displayName} minta bantuan`, {
          body: "Buka Rehat untuk melihat dan mengirim pesan.",
          tag: ping.requestId,
          requireInteraction: true,
        });
      } catch {
        // some browsers only allow notifications from a service worker
      }
    }
    return () => {
      clearInterval(snd);
      clearInterval(ttl);
      document.title = base;
    };
  }, [ping]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);

  return (
    <motion.div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.3 } }}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="emg-title"
    >
      <motion.div
        className="absolute inset-0 bg-[#2a0805]/55 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden
      />
      {/* screen-edge pulse */}
      <motion.div
        aria-hidden
        className="pointer-events-none absolute inset-0 shadow-[inset_0_0_0_6px_var(--color-danger),inset_0_0_120px_20px_rgb(180_35_24/0.7)]"
        animate={reduce ? undefined : { opacity: [1, 0.35, 1] }}
        transition={{ duration: 1.1, repeat: Number.POSITIVE_INFINITY }}
      />
      <motion.div
        className="relative w-full max-w-md overflow-hidden rounded-3xl bg-danger p-6 text-danger-fg shadow-[0_40px_80px_-20px_rgb(0_0_0/0.6)]"
        initial={{ scale: 0.4, y: 60, rotate: -4, filter: "blur(12px)" }}
        animate={{
          scale: 1,
          y: 0,
          rotate: 0,
          filter: "blur(0px)",
          transitionEnd: { filter: "none" },
        }}
        exit={{ scale: 0.8, y: 40, opacity: 0 }}
        transition={{ type: "spring", stiffness: 300, damping: 18 }}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup"
          className="absolute top-3 right-3 rounded-full p-2 hover:bg-white/15"
        >
          <X size={22} />
        </button>
        <div className="relative mx-auto mb-4 flex size-28 items-center justify-center">
          {!reduce &&
            [0, 1, 2].map((i) => (
              <motion.span
                key={`r${i}`}
                aria-hidden
                className="absolute inset-0 rounded-full border-4 border-white"
                initial={{ scale: 0.5, opacity: 0.9 }}
                animate={{ scale: 1.9, opacity: 0 }}
                transition={{
                  duration: 1.8,
                  repeat: Number.POSITIVE_INFINITY,
                  delay: i * 0.6,
                  ease: "easeOut",
                }}
              />
            ))}
          <motion.span
            className="relative flex size-20 items-center justify-center rounded-full bg-white text-danger"
            animate={
              reduce
                ? undefined
                : { scale: [1, 1.12, 1], rotate: [0, -8, 8, 0] }
            }
            transition={{ duration: 0.9, repeat: Number.POSITIVE_INFINITY }}
          >
            <HandHelping size={42} aria-hidden />
          </motion.span>
        </div>
        <p className="text-center text-sm font-semibold tracking-widest uppercase opacity-90">
          Permintaan bantuan
        </p>
        <h2 id="emg-title" className="mt-1 text-center text-3xl font-bold">
          {ping.displayName}
        </h2>
        <p className="mt-1 text-center text-base opacity-90">
          menekan tombol bantuan di HP · {ago}
        </p>
        <div className="mt-6 grid gap-2">
          <Button
            variant="secondary"
            size="xl"
            icon={MessageCircle}
            className="!border-white !bg-white !text-danger"
            onClick={() => onOpen("message")}
          >
            Buka dan kirim pesan
          </Button>
          <Button
            variant="ghost"
            icon={Phone}
            className="!text-white hover:!bg-white/15"
            onClick={() => onOpen("live")}
          >
            Lihat live pasien
          </Button>
        </div>
        <p className="mt-4 text-center text-xs opacity-80">
          Bila darurat medis, hubungi 119 / layanan darurat setempat. Rehat
          tidak menilai kondisi pasien.
        </p>
      </motion.div>
    </motion.div>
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
