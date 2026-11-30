"use client";
// IoT tab on /phone: the planned Tier 1 setup (two pods), laid out like the Mobile tab so both
// feel the same (same placement chips, same big start button).
//
// HONEST SIMULATION: the firmware does not exist yet. "Cari perangkat" is a timed fake scan, and
// "Mulai latihan" starts a session from generated movement (ReplaySource via onStart), not a real
// pod. Such sessions are stored with source "replay" and labelled as a recording everywhere
// (session subtitle, history, dashboard condition), so nothing pretends a pod measured anything.
// The badge "Tier 1 · simulasi" stays for the same reason.
//
// The "Kalau ada bahaya" card keeps the IoT tab from being a screen without an emergency exit:
// what happens on a breach / lost sensor (therapist envelope + not-monitored = not-safe rule,
// AGENTS.md) and the same SOS button as everywhere else.
import {
  Bluetooth,
  CheckCircle2,
  MapPin,
  PauseCircle,
  Play,
  RefreshCw,
  TriangleAlert,
  Volume2,
  WifiOff,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { EmergencyCall } from "@/components/care/EmergencyCall";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { choiceChip } from "@/components/ui/choice";
import { IoTPreview } from "./IoTPreview";

type Pod = "bicep" | "forearm" | "both";
type Side = "L" | "R";
type PairKind = "idle" | "searching" | "found";

const POD_LABEL: Record<Pod, string> = {
  bicep: "Bicep",
  forearm: "Forearm",
  both: "Bicep + forearm",
};
const POD_HINT: Record<Pod, string> = {
  bicep: "Satu pod di bicep, buat ngukur kemiringan lengan atas.",
  forearm:
    "Satu pod di forearm. Cocok buat latihan dengan lengan atas di meja.",
  both: "Dua pod sekaligus. Sudut siku dihitung dari dua-duanya.",
};

const DANGER = [
  {
    icon: Volume2,
    text: "Gerakan lewat batas dari terapis: HP kasih suara, terus latihan dijeda kalau terapis ngaturnya begitu.",
  },
  {
    icon: PauseCircle,
    text: "Sensor putus atau baterai pod habis: latihan langsung dijeda. Nggak terpantau = nggak aman.",
  },
] as const;

export function IoTPage({
  onStart,
  emergencyExtra,
}: {
  /** Start the simulated session (generated movement, recorded as "replay"). */
  onStart: () => void;
  /** Extra action in the SOS sheet (e.g. "Minta bantuan perawat" for a signed-in patient). */
  emergencyExtra?: React.ReactNode;
}) {
  const [pod, setPod] = useState<Pod>("bicep");
  const [side, setSide] = useState<Side>("R");
  const [pair, setPair] = useState<PairKind>("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const search = () => {
    clearTimeout(timer.current);
    setPair("searching");
    timer.current = setTimeout(() => setPair("found"), 900);
  };

  return (
    <div className="space-y-5">
      <Card className="space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-semibold">
              Pasang sensor
            </h2>
            <p className="mt-1 text-sm text-muted">
              Dua pod: satu di bicep, satu di forearm.
            </p>
          </div>
          <span className="shrink-0 whitespace-nowrap rounded-full bg-warning-soft px-2 py-0.5 text-xs font-medium text-warning">
            Tier 1 · simulasi
          </span>
        </div>
        <IoTPreview />

        {pair === "found" ? (
          <output className="block space-y-2 rounded-(--radius-control) bg-success-soft p-3 text-sm leading-relaxed text-text">
            <span className="flex items-start gap-2">
              <CheckCircle2
                size={18}
                className="mt-0.5 shrink-0 text-success"
                aria-hidden
              />
              <span>
                <span className="font-semibold">Sensor nyambung ke HP.</span>{" "}
                Data gerakan diterima dan diproses buat mantau latihan.
              </span>
            </span>
            <span className="flex items-start gap-2 text-muted">
              <WifiOff size={18} className="mt-0.5 shrink-0" aria-hidden />
              <span>
                Tanpa internet latihan tetap jalan. Sesi disimpan di HP dan
                dikirim ke dashboard perawat pas online.
              </span>
            </span>
          </output>
        ) : (
          <output className="flex items-center gap-2 rounded-(--radius-control) bg-surface-2 p-3 text-sm">
            <Bluetooth size={18} className="shrink-0 text-muted" aria-hidden />
            {pair === "idle"
              ? "Belum cari perangkat."
              : "Lagi nyari perangkat…"}
          </output>
        )}

        <Button
          variant={pair === "found" ? "secondary" : "primary"}
          icon={pair === "found" ? RefreshCw : Bluetooth}
          onClick={search}
          disabled={pair === "searching"}
          className="w-full"
        >
          {pair === "found" ? "Cari lagi" : "Cari perangkat"}
        </Button>
      </Card>

      <Card title="Pod dipasang di mana?" icon={MapPin}>
        <div className="mb-3 grid grid-cols-2 gap-2">
          {(["L", "R"] as const).map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={side === s}
              className={choiceChip(side === s)}
              onClick={() => setSide(s)}
            >
              Sisi {s === "L" ? "kiri" : "kanan"}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          {(["bicep", "forearm", "both"] as const).map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={pod === p}
              className={`${choiceChip(pod === p)} ${p === "both" ? "col-span-2" : ""}`}
              onClick={() => setPod(p)}
            >
              {POD_LABEL[p]}
            </button>
          ))}
        </div>
        <p className="mt-3 text-sm text-muted">{POD_HINT[pod]}</p>
      </Card>

      <Button
        size="xl"
        icon={Play}
        onClick={onStart}
        disabled={pair !== "found"}
      >
        Mulai latihan
      </Button>
      <p className="text-base text-muted">
        {pair === "found"
          ? "Gerakannya simulasi dulu, firmware pod belum ada. Layar tetap nyala selama latihan."
          : "Cari perangkat dulu, baru bisa mulai."}
      </p>

      <Card className="space-y-3 border-danger/30">
        <div className="flex items-center gap-2">
          <TriangleAlert
            size={20}
            className="shrink-0 text-danger"
            aria-hidden
          />
          <h2 className="font-display text-lg font-semibold">
            Kalau ada bahaya
          </h2>
        </div>
        <ul className="space-y-2">
          {DANGER.map(({ icon: Icon, text }) => (
            <li
              key={text}
              className="flex items-start gap-2 text-sm leading-relaxed"
            >
              <Icon
                size={18}
                className="mt-0.5 shrink-0 text-muted"
                aria-hidden
              />
              <span>{text}</span>
            </li>
          ))}
        </ul>
        <p className="text-sm text-muted">
          Ada tanda stroke atau keadaan darurat? Pencet SOS.
        </p>
        <EmergencyCall variant="block" extra={emergencyExtra} />
      </Card>
    </div>
  );
}
