"use client";
// Demo of the planned Tier 1 setup screen. Pairing here is a timed simulation, not a real BLE
// scan: the firmware does not exist yet. Every status line says so, and no session can be started
// from this screen. The phone stays the sensing source in the prototype.
import {
  ArrowLeft,
  Bluetooth,
  Check,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Tabs } from "@/components/ui/Tabs";
import { IoTPreview } from "./IoTPreview";

type Placement = "bicep" | "forearm" | "both";
type PairKind = "idle" | "searching" | "found";

const PLACEMENT: Record<Placement, string> = {
  bicep: "Satu pod di lengan atas. Mengukur kemiringan lengan atas.",
  forearm:
    "Satu pod di lengan bawah. Cocok untuk gerakan dengan lengan atas bersandar.",
  both: "Dua pod dipakai bersama. Sudut siku dihitung dari kedua segmen.",
};

export function IoTPage({ onBack }: { onBack: () => void }) {
  const [placement, setPlacement] = useState<Placement>("bicep");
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
      <Button variant="secondary" icon={ArrowLeft} onClick={onBack}>
        Kembali ke sensor HP
      </Button>

      <Card className="space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-semibold">
              Pemasangan sensor
            </h2>
            <p className="mt-1 text-sm text-muted">
              Dua pod, satu di lengan atas dan satu di lengan bawah.
            </p>
          </div>
          <span className="shrink-0 whitespace-nowrap rounded-full bg-warning-soft px-2 py-0.5 text-xs font-medium text-warning">
            Demo · Tier 1
          </span>
        </div>
        <IoTPreview />

        <output className="flex items-center gap-2 rounded-(--radius-control) bg-surface-2 p-3 text-sm">
          {pair === "found" ? (
            <Check size={18} className="shrink-0 text-success" aria-hidden />
          ) : (
            <Bluetooth size={18} className="shrink-0 text-muted" aria-hidden />
          )}
          <span>
            {pair === "idle" && "Perangkat belum dicari."}
            {pair === "searching" && "Mencari perangkat (simulasi)..."}
            {pair === "found" && (
              <>
                Demo: pod terdeteksi. Tidak ada perang sungguhan yang
                tersambung.
              </>
            )}
          </span>
        </output>

        <Button
          icon={pair === "found" ? RefreshCw : Bluetooth}
          onClick={search}
          disabled={pair === "searching"}
          className="w-full"
        >
          {pair === "found"
            ? "Ulangi pencarian (demo)"
            : "Cari perangkat (demo)"}
        </Button>
      </Card>

      <Card className="space-y-3">
        <div>
          <h2 className="font-display text-lg font-semibold">
            Dipasang di mana?
          </h2>
          <p className="mt-1 text-sm text-muted">
            Pilih sesuai latihan yang akan dijalankan.
          </p>
        </div>
        <Tabs<Placement>
          fill
          items={[
            { id: "bicep", label: "Bicep" },
            { id: "forearm", label: "Forearm" },
            { id: "both", label: "Keduanya" },
          ]}
          value={placement}
          onChange={setPlacement}
        />
        <p className="text-sm leading-relaxed text-muted">
          {PLACEMENT[placement]}
        </p>
      </Card>

      <div className="flex gap-2 rounded-(--radius-card) bg-warning-soft p-4 text-sm leading-relaxed text-warning">
        <ShieldAlert size={18} className="mt-0.5 shrink-0" aria-hidden />
        <p>
          Ini simulasi tampilan IoT. Firmware dan sensor belum tersedia, jadi
          tidak ada koneksi perangkat sungguhan. Latihan tetap memakai sensor
          gerak HP.
        </p>
      </div>
    </div>
  );
}
