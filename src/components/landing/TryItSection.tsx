"use client";
import { Pause, Smartphone, Square } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { AngleGauge } from "@/components/rehab/AngleGauge";
import { ExampleBadge } from "@/components/ui/Badge";
import { QrCode } from "@/components/ui/QrCode";
import { StatusPill, type StatusTone } from "@/components/ui/StatusPill";
import { useWakeLock } from "@/hooks/useWakeLock";
import { vibrateCue } from "@/lib/haptics";
import { DEMO_ENVELOPE } from "@/lib/landing/content";
import { calibrate, TiltFilter } from "@/lib/rehab/angle";
import { CUES } from "@/lib/rehab/cues";
import { CALIBRATION_MS, EXAMPLE_REPS } from "@/lib/rehab/defaults";
import { EnvelopeChecker } from "@/lib/rehab/envelope";
import { RepCounter } from "@/lib/rehab/reps";
import { PhoneSource } from "@/lib/sensor/phoneSource";
import type { Sample } from "@/lib/sensor/types";
import { speak, unlockSpeech } from "@/lib/speech";
import { Em, Eyebrow, Heading, Reveal, Section } from "./primitives";
// "Your phone is the sensor": the landing page's own live demo. On a phone, one tap starts the
// SAME code path as the patient app: PhoneSource -> 3 s calibration -> TiltFilter ->
// RepCounter -> EnvelopeChecker -> spoken cue + vibration, with the "lost" watchdog pausing it
// when the sensor stops. The page background then reads this phone's gravity too.
// On a laptop it shows a QR code to open this page on a phone (generated locally, no service).
// Nothing is sent anywhere: samples stay in this tab and are dropped when you leave.
import { PhoneDock } from "./world/PhoneDock";

type Phase =
  | "idle"
  | "denied"
  | "unsupported"
  | "calibrating"
  | "running"
  | "lost"
  | "stopped";
const PHASE: Record<Phase, { tone: StatusTone; label: string }> = {
  idle: { tone: "idle", label: "Belum mulai" },
  denied: { tone: "danger", label: "Izin sensor ditolak" },
  unsupported: { tone: "danger", label: "Sensor tidak tersedia" },
  calibrating: { tone: "busy", label: "Kalibrasi, tahan diam" },
  running: { tone: "ok", label: "Terpantau" },
  lost: { tone: "danger", label: "Tidak terpantau, dijeda" },
  stopped: { tone: "idle", label: "Dihentikan" },
};

/** Broadcast this phone's apparent gravity (screen axes) to the page background. */
function broadcastGravity(s: Sample | null) {
  window.dispatchEvent(
    new CustomEvent("rehat:gravity", {
      detail: s ? { gx: -s.ax, gy: s.ay } : null,
    }),
  );
}

export function TryItSection() {
  const [kind, setKind] = useState<"unknown" | "phone" | "desk">("unknown");
  const [url, setUrl] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [view, setView] = useState({
    angle: null as number | null,
    vel: 0,
    reps: 0,
    hz: 0,
    calib: 0,
  });
  const [cue, setCue] = useState<{ text: string; t: number } | null>(null);
  const [breaches, setBreaches] = useState(0);
  const src = useRef<PhoneSource | null>(null);
  useWakeLock(phase === "running" || phase === "calibrating");

  useEffect(() => {
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    setKind(coarse && "DeviceMotionEvent" in window ? "phone" : "desk");
    setUrl(`${window.location.origin}/#coba`);
    return () => {
      src.current?.stop();
      broadcastGravity(null);
    };
  }, []);

  const stop = () => {
    src.current?.stop();
    src.current = null;
    broadcastGravity(null);
    setPhase("stopped");
  };

  const start = async () => {
    unlockSpeech(); // iOS: must happen inside the tap
    const perm = await PhoneSource.requestPermission();
    if (perm !== "granted") {
      setPhase(perm === "denied" ? "denied" : "unsupported");
      return;
    }
    src.current?.stop();
    const s = new PhoneSource();
    src.current = s;
    setBreaches(0);
    setCue(null);
    setPhase("calibrating");

    const calib: Sample[] = [];
    let t0 = 0;
    let filter: TiltFilter | null = null;
    const reps = new RepCounter(EXAMPLE_REPS);
    const checker = new EnvelopeChecker(DEMO_ENVELOPE);
    let lastUi = 0;
    let n = 0;
    let rateT = 0;
    let hz = 0;
    let lastBg = 0;

    s.onStatus((st) => {
      if (st === "lost") setPhase("lost");
      else if (filter) setPhase("running");
    });
    s.onSample((x) => {
      const now = performance.now();
      n++;
      if (!rateT) rateT = now;
      if (now - rateT > 1000) {
        hz = (n * 1000) / (now - rateT); // measured, never assumed
        n = 0;
        rateT = now;
      }
      if (now - lastBg > 50) {
        lastBg = now;
        broadcastGravity(x);
      }
      if (!filter) {
        if (!t0) t0 = x.t;
        calib.push(x);
        if (x.t - t0 >= CALIBRATION_MS) {
          const c = calibrate(calib);
          if (c.ok) {
            filter = new TiltFilter(c.g0);
            setPhase("running");
          } else {
            calib.length = 0; // moved: restart the steady streak
            t0 = 0;
          }
        }
        if (now - lastUi > 100) {
          lastUi = now;
          setView((v) => ({
            ...v,
            calib: Math.min(1, t0 ? (x.t - t0) / CALIBRATION_MS : 0),
            hz,
          }));
        }
        return;
      }
      const out = filter.update(x);
      reps.update(out.angleDeg);
      const b = checker.update(x.t, out.angleDeg, out.velDegS);
      if (b) {
        const text = CUES[b.kind];
        speak(text);
        vibrateCue();
        setCue({ text, t: now });
        setBreaches((k) => k + 1);
      }
      if (now - lastUi > 66) {
        lastUi = now;
        setView({
          angle: out.angleDeg,
          vel: out.velDegS,
          reps: reps.count,
          hz,
          calib: 1,
        });
      }
    });
    await s.start();
  };

  useEffect(() => {
    if (!cue) return;
    const id = setTimeout(() => setCue(null), 2500);
    return () => clearTimeout(id);
  }, [cue]);

  const active =
    phase === "calibrating" || phase === "running" || phase === "lost";
  const ui = PHASE[phase];
  const over = view.angle !== null && view.angle > DEMO_ENVELOPE.maxAngleDeg;

  return (
    <Section id="coba" className="py-20 sm:py-32">
      <div className="relative overflow-hidden rounded-[2rem] border border-border bg-paper p-6 sm:p-10 lg:p-14">
        <div className="grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr]">
          <Reveal>
            <Eyebrow n="10">Coba sekarang</Eyebrow>
            <Heading className="mt-4">
              HP di tangan Anda <Em>adalah</Em> sensornya.
            </Heading>
            <p className="mt-5 max-w-lg text-lg leading-relaxed text-muted">
              Tanpa instal. Kode yang sama dengan aplikasi pasien berjalan di
              tab ini: kalibrasi, sudut, batas, aba-aba suara. Kunci layar atau
              pindah tab, dan lihat latihan dijeda. Latar halaman juga ikut
              membaca gravitasi dari HP Anda.
            </p>
            <ol className="mt-6 space-y-2 text-muted">
              <li>
                <span className="font-mono text-primary">1</span> · Pegang HP
                tegak, diam 3 detik.
              </li>
              <li>
                <span className="font-mono text-primary">2</span> · Miringkan
                perlahan ke depan, seperti lengan terangkat.
              </li>
              <li>
                <span className="font-mono text-primary">3</span> · Lewati{" "}
                {DEMO_ENVELOPE.maxAngleDeg}° dan tahan: HP bicara.
              </li>
            </ol>
            <p className="mt-5 text-xs text-muted">
              Data sensor tidak dikirim ke mana pun. Ini demo, bukan alat ukur
              klinis.
            </p>
            {kind === "desk" && (
              <PhoneDock
                mode="coba"
                className="mt-6 hidden h-52 w-32 lg:block"
              />
            )}
          </Reveal>

          <Reveal delay={0.08}>
            {kind === "desk" ? (
              <div
                data-tilt
                className="mx-auto flex max-w-sm flex-col items-center gap-4 rounded-[1.6rem] border border-border bg-surface p-6 text-center"
              >
                <QrCode
                  value={url || "/"}
                  size={200}
                  label="Kode QR untuk membuka halaman ini di HP"
                />
                <div className="font-semibold">Pindai dengan HP</div>
                <p className="text-sm text-muted">
                  Sensor gerak hanya ada di HP. Halaman harus dibuka lewat HTTPS
                  agar browser mengizinkan sensor.
                </p>
              </div>
            ) : (
              <div
                data-tilt
                className="mx-auto max-w-sm rounded-[1.6rem] border border-ink-line bg-ink p-5 text-primary-fg"
              >
                <div className="flex items-center justify-between gap-2">
                  <StatusPill tone={ui.tone} label={ui.label} />
                  <span className="font-mono text-xs text-white/50">
                    {view.hz ? `${view.hz.toFixed(0)} Hz terukur` : "-- Hz"}
                  </span>
                </div>
                <div className="mt-3 rounded-2xl bg-surface p-3 text-text">
                  <AngleGauge
                    angleDeg={phase === "running" ? view.angle : null}
                    limitDeg={DEMO_ENVELOPE.maxAngleDeg}
                    over={over}
                  />
                  {phase === "calibrating" && (
                    <div className="mx-2 mb-1 h-1.5 overflow-hidden rounded-full bg-surface-2">
                      <motion.div
                        className="h-full bg-primary"
                        animate={{ width: `${view.calib * 100}%` }}
                      />
                    </div>
                  )}
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 font-mono text-sm">
                  <div>
                    <div className="text-[0.6rem] uppercase text-white/50">
                      rep
                    </div>
                    {view.reps}
                  </div>
                  <div>
                    <div className="text-[0.6rem] uppercase text-white/50">
                      °/s
                    </div>
                    {view.vel.toFixed(0)}
                  </div>
                  <div>
                    <div className="text-[0.6rem] uppercase text-white/50">
                      lewat batas
                    </div>
                    {breaches}
                  </div>
                </div>
                <div className="mt-3 min-h-11" aria-live="assertive">
                  <AnimatePresence>
                    {cue && (
                      <motion.div
                        key={cue.t}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        className="rounded-xl bg-danger px-3 py-2 text-sm text-danger-fg"
                      >
                        “{cue.text}” · melewati batas contoh
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
                {active ? (
                  <button
                    type="button"
                    onClick={stop}
                    className="mt-2 inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-full border border-white/20 font-semibold"
                  >
                    {phase === "lost" ? (
                      <Pause size={18} aria-hidden />
                    ) : (
                      <Square size={16} aria-hidden />
                    )}
                    Hentikan
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={start}
                    className="mt-2 inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-white font-semibold text-ink active:scale-[0.98]"
                  >
                    <Smartphone size={18} aria-hidden />
                    Pakai sensor HP saya
                  </button>
                )}
                <div className="mt-3">
                  <ExampleBadge />
                </div>
              </div>
            )}
          </Reveal>
        </div>
      </div>
    </Section>
  );
}
