"use client";
// IoT tab on /phone: the planned Tier 1 setup (two pods), laid out like the Mobile tab so both
// feel the same (same placement chips, same big start button).
//
// HONEST SIMULATION: the firmware does not exist yet. "Cari perangkat" is a timed fake scan, and
// "Mulai latihan" starts a session from generated movement (ReplaySource via onStart), not a real
// pod. Such sessions are stored with source "replay" and labelled as a recording everywhere
// (session subtitle, history, dashboard condition), so nothing pretends a pod measured anything.
// (Team removed the "Tier 1 · simulasi" badge on 30 Nov; the session labels above remain.)
//
// The "Peringatan" card keeps the IoT tab from being a screen without an emergency exit:
// what happens on a breach / lost sensor (therapist envelope + not-monitored = not-safe rule,
// AGENTS.md) and the same SOS button as everywhere else.
import {
  Bluetooth,
  CheckCircle2,
  PauseCircle,
  Play,
  RefreshCw,
  SlidersHorizontal,
  TriangleAlert,
  Volume2,
  WifiOff,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { EmergencyCall } from "@/components/care/EmergencyCall";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Disclosure } from "@/components/ui/Disclosure";
import type { Placement } from "@/lib/live/placement";
import { IoTPreview } from "./IoTPreview";
import { PlacementPicker } from "./PlacementPicker";

type PairKind = "idle" | "searching" | "found";

const DANGER = [
  {
    icon: Volume2,
    text: "Gerakan melewati batas: HP akan memberikan peringatan suara. Latihan dijeda otomatis jika diaktifkan oleh terapis.",
  },
  {
    icon: PauseCircle,
    text: "Sensor terputus atau baterai pod habis: Latihan akan dijeda hingga pemantauan kembali tersedia.",
  },
] as const;

export function IoTPage({
  onStart,
  emergencyExtra,
  programCard,
  placement: controlledPlacement,
  onPlacementChange,
  taken,
}: {
  /** Start the simulated session (generated movement, recorded as "replay"). */
  onStart: () => void;
  /** Extra action in the SOS sheet (e.g. "Minta bantuan terapis" for a signed-in patient). */
  emergencyExtra?: React.ReactNode;
  /** Therapist exercise selector card (matches the Mobile tab when a program exists). */
  programCard?: React.ReactNode;
  /** Shared placement state from /phone (falls back to local state when omitted). */
  placement?: Placement | null;
  onPlacementChange?: (p: Placement) => void;
  taken?: Record<string, string>;
}) {
  // Pod placement, same model as the phone's (side + segment).
  const [localPlacement, setLocalPlacement] = useState<Placement | null>({
    segment: "upper-arm",
    side: "R",
  });
  const placement = controlledPlacement ?? localPlacement;
  const setPlacement = onPlacementChange ?? setLocalPlacement;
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
            <p className="mt-1 text-base text-muted">
              Pasang pod di bagian tubuh yang mau dipantau.
            </p>
          </div>
        </div>
        <IoTPreview />

        {pair === "found" ? (
          <output className="block space-y-2 rounded-(--radius-control) bg-success-soft p-3 text-base leading-relaxed text-text">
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
                dikirim ke dashboard terapis pas online.
              </span>
            </span>
          </output>
        ) : (
          <output className="flex items-center gap-2 rounded-(--radius-control) bg-surface-2 p-3 text-base">
            <Bluetooth size={18} className="shrink-0 text-muted" aria-hidden />
            {pair === "idle"
              ? "Belum cari perangkat."
              : "Lagi nyari perangkat…"}
          </output>
        )}

        <Button
          variant={pair === "found" ? "secondary" : "primary"}
          stable
          icon={pair === "found" ? RefreshCw : Bluetooth}
          onClick={search}
          disabled={pair === "searching"}
          className="min-h-12 w-full"
        >
          {pair === "found" ? "Cari lagi" : "Cari perangkat"}
        </Button>
      </Card>

      {programCard ? (
        <>
          {programCard}
          <Disclosure
            title="Ganti latihan / posisi Pod"
            icon={SlidersHorizontal}
          >
            <PlacementPicker
              value={placement}
              onChange={setPlacement}
              device="Pod"
              taken={taken}
            />
          </Disclosure>
        </>
      ) : (
        <PlacementPicker
          value={placement}
          onChange={setPlacement}
          device="Pod"
          taken={taken}
        />
      )}

      <Button
        size="xl"
        stable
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
          <h2 className="font-display text-lg font-semibold">Peringatan</h2>
        </div>
        <ul className="space-y-2">
          {DANGER.map(({ icon: Icon, text }) => (
            <li
              key={text}
              className="flex items-start gap-2 text-base leading-relaxed"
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
        <div className="space-y-0.5 text-base">
          <p className="font-medium text-text">
            Ada tanda stroke atau keadaan darurat?
          </p>
          <p className="text-muted">
            Segera hentikan latihan dan tekan tombol SOS
          </p>
        </div>
        <EmergencyCall variant="block" extra={emergencyExtra} />
      </Card>
    </div>
  );
}
