"use client";
// What the patient SEES when the nurse presses "Bunyikan" / "Panggil" / "Cari HP".
// Sound can be blocked (phone muted, page never tapped, iOS), so the ping also takes over the
// screen with a big pulsing card for a few seconds. Tap to dismiss. It only asks for attention:
// it never starts, stops or changes an exercise.
import { BellRing, PhoneCall, Smartphone } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { audioReady } from "@/lib/chime";

export const PING_EVENT = "rehat:ping";
type Kind = "chime" | "call" | "find";

const TEXT: Record<Kind, { title: string; icon: typeof BellRing }> = {
  chime: { title: "Perawat membunyikan HP ini", icon: BellRing },
  call: { title: "Perawat memanggil. Silakan lihat HP.", icon: PhoneCall },
  find: { title: "HP ini di sini", icon: Smartphone },
};

export function PingFlash() {
  const [ping, setPing] = useState<{
    kind: Kind;
    n: number;
    muted: boolean;
  } | null>(null);
  useEffect(() => {
    let n = 0;
    let t: ReturnType<typeof setTimeout> | undefined;
    const on = (e: Event) => {
      const kind = ((e as CustomEvent).detail as Kind) ?? "chime";
      n += 1;
      // Checked after playChime ran: still not running = the browser blocked the sound.
      setTimeout(() => setPing({ kind, n, muted: !audioReady() }), 50);
      clearTimeout(t);
      t = setTimeout(() => setPing(null), 6000);
    };
    window.addEventListener(PING_EVENT, on);
    return () => {
      window.removeEventListener(PING_EVENT, on);
      clearTimeout(t);
    };
  }, []);
  const m = ping ? TEXT[ping.kind] : null;
  return (
    <AnimatePresence>
      {ping && m && (
        <motion.button
          key={ping.n}
          type="button"
          onClick={() => setPing(null)}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-5 bg-primary/92 p-8 text-center text-primary-fg"
          aria-live="assertive"
        >
          <motion.span
            className="flex size-32 items-center justify-center rounded-full bg-white/15"
            animate={{ scale: [1, 1.12, 1], rotate: [0, -10, 10, -6, 0] }}
            transition={{ duration: 0.9, repeat: Number.POSITIVE_INFINITY }}
          >
            <m.icon size={64} aria-hidden />
          </motion.span>
          <span className="text-3xl font-bold leading-tight">{m.title}</span>
          {ping.muted && (
            <span className="max-w-xs text-lg opacity-90">
              Suara belum aktif. Ketuk layar sekali agar panggilan berikutnya
              berbunyi.
            </span>
          )}
          <span className="text-base opacity-75">Ketuk untuk menutup</span>
        </motion.button>
      )}
    </AnimatePresence>
  );
}
