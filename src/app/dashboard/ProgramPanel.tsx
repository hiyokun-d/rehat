"use client";
// Program + safety envelope per exercise, for one patient. Every save is a NEW envelope version
// (server: append-only), and phones then pull it from the server (never pushed over live).
import { BookOpen, Plus, Save, ShieldAlert, Trash2 } from "lucide-react";
import { useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Badge, ExampleBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Slider } from "@/components/ui/Slider";
import { Tabs } from "@/components/ui/Tabs";
import { cn } from "@/lib/cn";
import { EXAMPLE_ENVELOPE } from "@/lib/rehab/defaults";
import { presetsFor } from "@/lib/rehab/presets";
import { api, type DashError, type PatientDetail } from "./_lib/api";

type Ex = NonNullable<PatientDetail["program"]>["exercises"][number];

// TODO(BE): Persist target side on PlanExercise.side (Prisma migration + /api/plan-exercises + /api/bundle).
type ExerciseSide = "LEFT" | "RIGHT";
const SIDE_LABEL: Record<ExerciseSide, string> = {
  LEFT: "Kiri",
  RIGHT: "Kanan",
};
const sideKey = (id: string) => `rehat.programSide.${id}`;

function readLocalSide(id: string): ExerciseSide {
  if (typeof window === "undefined") return "RIGHT";
  try {
    return window.localStorage.getItem(sideKey(id)) === "LEFT"
      ? "LEFT"
      : "RIGHT";
  } catch {
    return "RIGHT";
  }
}

function writeLocalSide(id: string, side: ExerciseSide) {
  try {
    window.localStorage.setItem(sideKey(id), side);
  } catch {
    // ignore storage failures (private mode / quota)
  }
}

function EnvelopeEditor({
  pe,
  side,
  onSideChange,
  onSaved,
}: {
  pe: Ex;
  side: ExerciseSide;
  onSideChange: (next: ExerciseSide) => void;
  onSaved: () => void;
}) {
  const e = pe.envelope;
  const [v, setV] = useState({
    maxAngleDeg: e?.maxAngleDeg ?? EXAMPLE_ENVELOPE.maxAngleDeg,
    maxVelDegPerS: e?.maxVelDegPerS ?? EXAMPLE_ENVELOPE.maxVelDegPerS,
    debounceMs: e?.debounceMs ?? EXAMPLE_ENVELOPE.debounceMs,
    pauseSeconds: e?.pauseSeconds ?? EXAMPLE_ENVELOPE.pauseSeconds ?? 10,
    onBreach: e?.onBreach ?? ("CUE_AND_PAUSE" as const),
    notifyCaregiver: e?.notifyCaregiver ?? true,
  });
  // Published reference angles (src/lib/rehab/presets.ts). Fill the slider only, never save.
  const presets = presetsFor(pe.exercise.slug);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const dirty =
    !e ||
    e.maxAngleDeg !== v.maxAngleDeg ||
    e.maxVelDegPerS !== v.maxVelDegPerS ||
    e.debounceMs !== v.debounceMs ||
    e.pauseSeconds !== v.pauseSeconds ||
    e.onBreach !== v.onBreach ||
    e.notifyCaregiver !== v.notifyCaregiver;

  const save = async () => {
    setBusy(true);
    setErr(null);
    try {
      await api.putEnvelope({ planExerciseId: pe.id, ...v });
      onSaved();
    } catch (x) {
      setErr((x as DashError).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {!e && (
        <Alert tone="warning" title="Belum ada batas">
          Pasien belum bisa kirim sesi ini sebelum batasnya diisi.
        </Alert>
      )}
      <div className="grid gap-x-10 gap-y-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          {presets.length > 0 && (
            <div>
              <div className="mb-1 flex items-center gap-1.5 text-base font-medium">
                <BookOpen size={16} aria-hidden /> Referensi sudut
              </div>
              <p className="mb-2 text-sm text-muted">
                Titik awal dari literatur. Tap buat isi slider, kamu yang
                mutusin & simpan.
              </p>
              <div className="flex flex-wrap gap-2">
                {presets.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setV({ ...v, maxAngleDeg: p.maxAngleDeg })}
                    aria-pressed={v.maxAngleDeg === p.maxAngleDeg}
                    title={`Sumber: ${p.source.name}`}
                    className={cn(
                      "min-h-11 cursor-pointer rounded-full border px-3 text-sm font-semibold transition-colors",
                      v.maxAngleDeg === p.maxAngleDeg
                        ? "border-primary bg-primary-soft text-primary"
                        : "border-border-control hover:bg-surface-2",
                    )}
                  >
                    {p.label} · {p.maxAngleDeg}°
                  </button>
                ))}
              </div>
            </div>
          )}
          <Slider
            label="Sudut maksimum"
            unit="°"
            min={10}
            max={180}
            value={v.maxAngleDeg}
            onChange={(x) => setV({ ...v, maxAngleDeg: x })}
            example={!e}
          />
          <Slider
            label="Kecepatan maksimum"
            unit="°/s"
            min={10}
            max={400}
            step={5}
            value={v.maxVelDegPerS}
            onChange={(x) => setV({ ...v, maxVelDegPerS: x })}
            example={!e}
          />
          <Slider
            label="Harus lewat batas selama"
            unit="ms"
            min={0}
            max={2000}
            step={50}
            value={v.debounceMs}
            onChange={(x) => setV({ ...v, debounceMs: x })}
            example={!e}
          />
          {v.onBreach === "CUE_AND_PAUSE" && (
            <Slider
              label="Lama latihan dijeda"
              unit="detik"
              min={1}
              max={120}
              value={v.pauseSeconds}
              onChange={(x) => setV({ ...v, pauseSeconds: x })}
              example={!e}
            />
          )}
        </div>
        <div className="space-y-4">
          <div>
            <div className="mb-1 text-base font-medium">Sisi latihan</div>
            <Tabs<ExerciseSide>
              items={[
                { id: "LEFT", label: "Kiri" },
                { id: "RIGHT", label: "Kanan" },
              ]}
              value={side}
              onChange={onSideChange}
            />
            <p className="mt-1.5 text-xs text-muted">
              UI sementara (tersimpan di browser ini, belum masuk backend/DB).
            </p>
          </div>
          <div>
            <div className="mb-1 text-base font-medium">Kalau lewat batas</div>
            <Tabs<"CUE_ONLY" | "CUE_AND_PAUSE">
              items={[
                { id: "CUE_ONLY", label: "Peringatan suara" },
                { id: "CUE_AND_PAUSE", label: "Suara + jeda latihan" },
              ]}
              value={v.onBreach}
              onChange={(onBreach) => setV({ ...v, onBreach })}
            />
          </div>
          <label className="flex min-h-11 items-center gap-3 text-base">
            <input
              type="checkbox"
              className="size-5 accent-(--color-primary)"
              checked={v.notifyCaregiver}
              onChange={(x) =>
                setV({ ...v, notifyCaregiver: x.target.checked })
              }
            />
            Kabari pendamping kalau terjadi
          </label>
          {err && <p className="text-base text-danger">{err}</p>}
          <div className="flex flex-wrap items-center gap-3">
            <Button icon={Save} onClick={save} loading={busy} disabled={!dirty}>
              {e ? `Simpan sebagai versi ${e.version + 1}` : "Simpan batas"}
            </Button>
            {e && (
              <span className="text-sm text-muted">
                Versi {e.version},{" "}
                {new Date(e.createdAt).toLocaleString("id-ID")}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function ProgramPanel({
  detail,
  reload,
  onEnvelopeSaved,
}: {
  detail: PatientDetail;
  reload: () => Promise<void>;
  onEnvelopeSaved: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [sides, setSides] = useState<Record<string, ExerciseSide>>(() => {
    const init: Record<string, ExerciseSide> = {};
    for (const pe of detail.program?.exercises ?? [])
      init[pe.id] = readLocalSide(pe.id);
    return init;
  });
  const [open, setOpen] = useState<string | null>(
    detail.program?.exercises[0]?.id ?? null,
  );
  const sideOf = (id: string): ExerciseSide => sides[id] ?? readLocalSide(id);
  const setSideFor = (id: string, next: ExerciseSide) => {
    writeLocalSide(id, next);
    setSides((prev) => ({ ...prev, [id]: next }));
  };
  const run = async <T,>(f: () => Promise<T>): Promise<T | null> => {
    setBusy(true);
    setErr(null);
    setNotice(null);
    try {
      const result = await f();
      await reload();
      return result;
    } catch (x) {
      setErr((x as DashError).message);
      return null;
    } finally {
      setBusy(false);
    }
  };

  const program = detail.program;
  if (!program)
    return (
      <Card title="Program latihan" icon={ShieldAlert}>
        <p className="mb-3 text-base text-muted">
          Pasien ini belum punya program.
        </p>
        {err && <p className="mb-2 text-base text-danger">{err}</p>}
        <Button
          icon={Plus}
          loading={busy}
          onClick={() =>
            run(() =>
              api.createProgram(detail.patient.id, "Program latihan di rumah"),
            )
          }
        >
          Bikin program
        </Button>
      </Card>
    );

  const inPlan = new Set(program.exercises.map((x) => x.exercise.id));
  const addable = detail.catalog.filter((c) => !inPlan.has(c.id));

  return (
    <div className="space-y-4">
      {err && (
        <p role="alert" className="text-base text-danger">
          {err}
        </p>
      )}
      {notice && (
        <output className="block text-base text-success">{notice}</output>
      )}
      {program.exercises.map((pe) => {
        const side = sideOf(pe.id);
        return (
          <Card
            key={pe.id}
            title={pe.exercise.name}
            icon={ShieldAlert}
            actions={
              <span className="flex flex-wrap items-center gap-1.5">
                <Badge tone="primary">{SIDE_LABEL[side]}</Badge>
                {pe.envelope ? (
                  <Badge tone="success">sudah ada batas</Badge>
                ) : (
                  <Badge tone="warning">belum ada batas</Badge>
                )}
              </span>
            }
          >
            {open === pe.id ? (
              <EnvelopeEditor
                pe={pe}
                side={side}
                onSideChange={(next) => setSideFor(pe.id, next)}
                onSaved={() => {
                  onEnvelopeSaved();
                  reload();
                }}
              />
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-base tabular-nums">
                  {pe.envelope
                    ? `Sisi ${SIDE_LABEL[side]} · Sudut maks ${pe.envelope.maxAngleDeg}° · kecepatan maks ${pe.envelope.maxVelDegPerS}°/s · ${pe.envelope.onBreach === "CUE_AND_PAUSE" ? "jeda" : "suara saja"}`
                    : `Sisi ${SIDE_LABEL[side]} · Batas belum diisi.`}
                </p>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setOpen(pe.id)}
                >
                  Ubah
                </Button>
              </div>
            )}
            {confirmRemoveId === pe.id ? (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-(--radius-control) border border-danger/35 bg-danger-soft/40 p-3">
                <p className="text-sm font-medium text-text">
                  Hapus {pe.exercise.name} dari program? Riwayat sesi lama tetap
                  tersimpan.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="danger"
                    size="sm"
                    loading={busy}
                    onClick={async () => {
                      await run(() => api.removeExercise(pe.id));
                      setConfirmRemoveId(null);
                    }}
                  >
                    Ya, hapus
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={busy}
                    onClick={() => setConfirmRemoveId(null)}
                  >
                    Batal
                  </Button>
                </div>
              </div>
            ) : (
              <Button
                variant="ghost"
                size="sm"
                icon={Trash2}
                className="mt-3"
                disabled={busy}
                onClick={() => setConfirmRemoveId(pe.id)}
              >
                Hapus dari program
              </Button>
            )}
          </Card>
        );
      })}
      {addable.length > 0 && (
        <Card title="Tambah latihan" icon={Plus}>
          <div className="flex flex-wrap gap-2">
            {addable.map((c) => (
              <Button
                key={c.id}
                variant="secondary"
                icon={Plus}
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    const created = await api.addExercise(
                      program.id,
                      c.id,
                      program.exercises.length,
                    );
                    setOpen(created.id);
                    setNotice(
                      "Latihan ditambah. Isi batasnya dulu sebelum pasien mulai.",
                    );
                    return created;
                  })
                }
              >
                {c.name}
              </Button>
            ))}
          </div>
        </Card>
      )}
      {program.exercises.length === 0 && addable.length === 0 && (
        <p className="text-base text-muted">
          Katalog latihan masih kosong. Jalankan seed katalog (docs/DEMO.md).
        </p>
      )}
      <ExampleBadge />
    </div>
  );
}
