"use client";
// Program + safety envelope per exercise, for one patient. Every save is a NEW envelope version
// (server: append-only), and phones then pull it from the server (never pushed over live).
import {
  History,
  Plus,
  RotateCcw,
  Save,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Badge, ExampleBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useIsland } from "@/components/ui/Screen";
import { Sheet } from "@/components/ui/Sheet";
import { Slider } from "@/components/ui/Slider";
import { Tabs } from "@/components/ui/Tabs";
import { cn } from "@/lib/cn";
import { SEGMENTS } from "@/lib/live/placement";
import { EXAMPLE_ENVELOPE, exerciseSegment } from "@/lib/rehab/defaults";
import {
  api,
  type DashError,
  type EnvelopeRow,
  type PatientDetail,
} from "./_lib/api";

type Ex = NonNullable<PatientDetail["program"]>["exercises"][number];

type ExerciseSide = "LEFT" | "RIGHT";
const SIDE_LABEL: Record<ExerciseSide, string> = {
  LEFT: "Kiri",
  RIGHT: "Kanan",
};
const isAxialExercise = (slug: string) =>
  SEGMENTS[exerciseSegment(slug)]?.axial ?? false;

type GroupedExercise = {
  exercise: Ex["exercise"];
  left: Ex | null;
  right: Ex | null;
};

function groupExercises(list: Ex[]): GroupedExercise[] {
  const byId = new Map<string, GroupedExercise>();
  for (const pe of list) {
    let g = byId.get(pe.exercise.id);
    if (!g) {
      g = { exercise: pe.exercise, left: null, right: null };
      byId.set(pe.exercise.id, g);
    }
    if (pe.side === "LEFT") g.left = pe;
    else g.right = pe;
  }
  return [...byId.values()];
}

const DEFAULT_TARGET_REPS = 10;

function EnvelopeEditor({
  programId,
  exercise,
  pe,
  side,
  nextPosition,
  onSideChange,
  onSaved,
}: {
  programId: string;
  exercise: Ex["exercise"];
  pe: Ex | null;
  side: ExerciseSide;
  nextPosition: number;
  onSideChange: (next: ExerciseSide) => void;
  onSaved: () => void;
}) {
  const e = pe?.envelope ?? null;
  const history: EnvelopeRow[] = pe?.envelopes?.length
    ? pe.envelopes
    : e
      ? [e]
      : [];
  const [v, setV] = useState({
    maxAngleDeg: e?.maxAngleDeg ?? EXAMPLE_ENVELOPE.maxAngleDeg,
    maxVelDegPerS: e?.maxVelDegPerS ?? EXAMPLE_ENVELOPE.maxVelDegPerS,
    debounceMs: e?.debounceMs ?? EXAMPLE_ENVELOPE.debounceMs,
    pauseSeconds: e?.pauseSeconds ?? EXAMPLE_ENVELOPE.pauseSeconds ?? 10,
    targetReps: e?.targetReps ?? DEFAULT_TARGET_REPS,
    onBreach: e?.onBreach ?? ("CUE_AND_PAUSE" as const),
    notifyCaregiver: e?.notifyCaregiver ?? true,
  });
  const [busy, setBusy] = useState(false);
  const [activatingVersion, setActivatingVersion] = useState<number | null>(
    null,
  );
  const [err, setErr] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const island = useIsland();
  const targetLabel = isAxialExercise(exercise.slug)
    ? exercise.name
    : `${exercise.name} · ${SIDE_LABEL[side]}`;
  const dirty =
    !e ||
    e.maxAngleDeg !== v.maxAngleDeg ||
    e.maxVelDegPerS !== v.maxVelDegPerS ||
    e.debounceMs !== v.debounceMs ||
    e.pauseSeconds !== v.pauseSeconds ||
    e.targetReps !== v.targetReps ||
    e.onBreach !== v.onBreach ||
    e.notifyCaregiver !== v.notifyCaregiver;

  const save = async () => {
    setBusy(true);
    setErr(null);
    try {
      const targetId =
        pe?.id ??
        (await api.addExercise(programId, exercise.id, nextPosition, side)).id;
      const saved = await api.putEnvelope({ planExerciseId: targetId, ...v });
      island({
        tone: "success",
        icon: Save,
        title: `Versi ${saved.version} disimpan & aktif`,
        sub: targetLabel,
      });
      onSaved();
    } catch (x) {
      setErr((x as DashError).message);
    } finally {
      setBusy(false);
    }
  };

  const reuseVersion = async (item: EnvelopeRow) => {
    if (!pe?.id) return;
    setActivatingVersion(item.version);
    setErr(null);
    try {
      await api.activateEnvelope({
        planExerciseId: pe.id,
        version: item.version,
      });
      setV({
        maxAngleDeg: item.maxAngleDeg,
        maxVelDegPerS: item.maxVelDegPerS,
        debounceMs: item.debounceMs,
        pauseSeconds: item.pauseSeconds ?? 10,
        targetReps: item.targetReps ?? DEFAULT_TARGET_REPS,
        onBreach: item.onBreach,
        notifyCaregiver: item.notifyCaregiver,
      });
      setHistoryOpen(false);
      island({
        tone: "success",
        icon: RotateCcw,
        title: `Versi ${item.version} aktif`,
        sub: targetLabel,
      });
      onSaved();
    } catch (x) {
      setErr((x as DashError).message);
    } finally {
      setActivatingVersion(null);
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
          <Slider
            label="Sudut maksimum (ROM)"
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
            label="Tahan selama"
            unit="ms"
            min={0}
            max={2000}
            step={50}
            value={v.debounceMs}
            onChange={(x) => setV({ ...v, debounceMs: x })}
            example={!e}
          />
          <Slider
            label="Target repetisi"
            unit="rep"
            min={3}
            max={20}
            step={1}
            value={v.targetReps}
            onChange={(x) => setV({ ...v, targetReps: x })}
            example={!e || e.targetReps == null}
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
          {!isAxialExercise(exercise.slug) && (
            <div>
              <div className="mb-1 text-base font-medium">Sisi latihan</div>
              <Tabs<ExerciseSide>
                fill
                items={[
                  { id: "LEFT", label: "Kiri" },
                  { id: "RIGHT", label: "Kanan" },
                ]}
                value={side}
                onChange={onSideChange}
              />
            </div>
          )}
          <div>
            <div className="mb-1 text-base font-medium">Kalau lewat batas</div>
            <Tabs<"CUE_ONLY" | "CUE_AND_PAUSE">
              fill
              items={[
                { id: "CUE_ONLY", label: "Peringatan suara", short: "Suara" },
                {
                  id: "CUE_AND_PAUSE",
                  label: "Suara + jeda latihan",
                  short: "Suara + jeda",
                },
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
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              icon={Save}
              onClick={save}
              loading={busy}
              disabled={!dirty}
              className="flex-1 sm:flex-initial"
            >
              {e
                ? `Simpan sebagai versi ${(history[0]?.version ?? e.version) + 1}`
                : "Simpan batas"}
            </Button>
            {history.length > 0 && (
              <Button
                variant="secondary"
                icon={History}
                onClick={() => setHistoryOpen(true)}
                className="flex-1 sm:flex-initial"
              >
                {history.length > 1 ? `Riwayat (${history.length})` : "Riwayat"}
              </Button>
            )}
          </div>
          {e && (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <Badge tone="success">Aktif: Versi {e.version}</Badge>
              <span className="text-muted">
                {new Date(e.createdAt).toLocaleString("id-ID")}
              </span>
            </div>
          )}
          <Sheet
            open={historyOpen}
            onClose={() => setHistoryOpen(false)}
            label={`Riwayat batas ${exercise.name}`}
            title={`Riwayat batas · ${exercise.name}`}
          >
            <div className="space-y-3 px-1 pb-1">
              <p className="text-sm text-muted">
                Pilih versi yang sudah tersimpan untuk langsung dipakai lagi
                sebagai batas aktif tanpa menimpa versi lain.
              </p>
              <ul className="max-h-[60vh] space-y-2.5 overflow-y-auto pr-0.5">
                {history.map((item) => {
                  const isActive = item.version === e?.version;
                  const diffChip = (changed: boolean) =>
                    changed
                      ? "border-primary/45 bg-primary-soft/50 text-primary font-semibold"
                      : "border-border/70 bg-surface-2/70 text-text";
                  return (
                    <li
                      key={item.version}
                      className={cn(
                        "rounded-(--radius-control) border p-3.5",
                        isActive
                          ? "border-primary/40 bg-primary-soft/20"
                          : "border-border bg-surface",
                      )}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-base font-bold text-text">
                            Versi {item.version}
                          </span>
                          {isActive && <Badge tone="success">Aktif</Badge>}
                        </div>
                        <span className="text-xs text-muted tabular-nums">
                          {new Date(item.createdAt).toLocaleString("id-ID")}
                        </span>
                      </div>
                      <div className="mt-2.5 flex flex-wrap gap-1.5 text-xs tabular-nums">
                        <span
                          className={cn(
                            "rounded-full border px-2.5 py-1",
                            diffChip(!!e && item.maxAngleDeg !== e.maxAngleDeg),
                          )}
                        >
                          Sudut {item.maxAngleDeg}°
                        </span>
                        <span
                          className={cn(
                            "rounded-full border px-2.5 py-1",
                            diffChip(
                              !!e && item.maxVelDegPerS !== e.maxVelDegPerS,
                            ),
                          )}
                        >
                          Kecepatan {item.maxVelDegPerS}°/s
                        </span>
                        <span
                          className={cn(
                            "rounded-full border px-2.5 py-1",
                            diffChip(!!e && item.debounceMs !== e.debounceMs),
                          )}
                        >
                          Tahan {item.debounceMs} ms
                        </span>
                        {item.targetReps != null && (
                          <span
                            className={cn(
                              "rounded-full border px-2.5 py-1",
                              diffChip(
                                !!e &&
                                  (item.targetReps ?? null) !==
                                    (e.targetReps ?? null),
                              ),
                            )}
                          >
                            Target {item.targetReps} rep
                          </span>
                        )}
                        <span
                          className={cn(
                            "rounded-full border px-2.5 py-1",
                            diffChip(!!e && item.onBreach !== e.onBreach),
                          )}
                        >
                          {item.onBreach === "CUE_AND_PAUSE"
                            ? `Suara + jeda ${item.pauseSeconds ?? 10} dtk`
                            : "Peringatan suara"}
                        </span>
                        <span
                          className={cn(
                            "rounded-full border px-2.5 py-1",
                            diffChip(
                              !!e && item.notifyCaregiver !== e.notifyCaregiver,
                            ),
                          )}
                        >
                          {item.notifyCaregiver
                            ? "Kabari pendamping"
                            : "Tanpa notif pendamping"}
                        </span>
                      </div>
                      {!isActive && (
                        <div className="mt-3">
                          <Button
                            size="sm"
                            variant="secondary"
                            icon={RotateCcw}
                            loading={activatingVersion === item.version}
                            disabled={activatingVersion !== null}
                            onClick={() => reuseVersion(item)}
                          >
                            Pakai lagi
                          </Button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          </Sheet>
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
  const [sides, setSides] = useState<Record<string, ExerciseSide>>({});
  const [open, setOpen] = useState<string | null>(
    detail.program?.exercises[0]?.exercise.id ?? null,
  );
  const sideForGroup = (g: GroupedExercise): ExerciseSide =>
    sides[g.exercise.id] ?? (g.right ? "RIGHT" : g.left ? "LEFT" : "RIGHT");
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

  const groups = groupExercises(program.exercises);
  const inPlan = new Set(groups.map((g) => g.exercise.id));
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
      {groups.map((g) => {
        const axial = isAxialExercise(g.exercise.slug);
        const side = axial ? "RIGHT" : sideForGroup(g);
        const activePe = side === "LEFT" ? g.left : g.right;
        const leftEnv = g.left?.envelope ?? null;
        const rightEnv = g.right?.envelope ?? null;
        const anyEnv = axial ? (rightEnv ?? leftEnv) : (leftEnv ?? rightEnv);
        return (
          <Card
            key={g.exercise.id}
            title={g.exercise.name}
            icon={ShieldAlert}
            actions={
              <span className="flex flex-wrap items-center gap-1.5">
                {axial ? (
                  anyEnv ? (
                    <Badge tone="success">Aktif · v{anyEnv.version}</Badge>
                  ) : (
                    <Badge tone="warning">belum ada batas</Badge>
                  )
                ) : !leftEnv && !rightEnv ? (
                  <Badge tone="warning">belum ada batas</Badge>
                ) : (
                  <>
                    {leftEnv && (
                      <Badge tone="success">Kiri · v{leftEnv.version}</Badge>
                    )}
                    {rightEnv && (
                      <Badge tone="success">Kanan · v{rightEnv.version}</Badge>
                    )}
                  </>
                )}
              </span>
            }
          >
            {open === g.exercise.id ? (
              <EnvelopeEditor
                key={`${g.exercise.id}:${side}:${activePe?.id ?? "none"}:${activePe?.envelope?.version ?? 0}`}
                programId={program.id}
                exercise={g.exercise}
                pe={activePe}
                side={side}
                nextPosition={program.exercises.length}
                onSideChange={(next) =>
                  setSides((prev) => ({ ...prev, [g.exercise.id]: next }))
                }
                onSaved={() => {
                  onEnvelopeSaved();
                  reload();
                }}
              />
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-1 text-base tabular-nums">
                  {axial ? (
                    <p>
                      {anyEnv
                        ? `Sudut maks ${anyEnv.maxAngleDeg}° · kecepatan maks ${anyEnv.maxVelDegPerS}°/s${anyEnv.targetReps != null ? ` · target ${anyEnv.targetReps} rep` : ""} · ${anyEnv.onBreach === "CUE_AND_PAUSE" ? "jeda" : "suara saja"}`
                        : "Batas belum diisi."}
                    </p>
                  ) : !leftEnv && !rightEnv ? (
                    <p>Batas belum diisi (Kiri / Kanan).</p>
                  ) : (
                    (["LEFT", "RIGHT"] as const).map((s) => {
                      const env = s === "LEFT" ? leftEnv : rightEnv;
                      if (!env) return null;
                      return (
                        <p key={s}>
                          {SIDE_LABEL[s]}: Sudut maks {env.maxAngleDeg}° ·
                          kecepatan maks {env.maxVelDegPerS}°/s
                          {env.targetReps != null
                            ? ` · target ${env.targetReps} rep`
                            : ""}{" "}
                          ·{" "}
                          {env.onBreach === "CUE_AND_PAUSE"
                            ? "jeda"
                            : "suara saja"}
                        </p>
                      );
                    })
                  )}
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setOpen(g.exercise.id)}
                >
                  Ubah
                </Button>
              </div>
            )}
            {confirmRemoveId === g.exercise.id ? (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-(--radius-control) border border-danger/35 bg-danger-soft/40 p-3">
                <p className="text-sm font-medium text-text">
                  Hapus {g.exercise.name} dari program? Riwayat sesi lama tetap
                  tersimpan.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="danger"
                    size="sm"
                    loading={busy}
                    onClick={async () => {
                      await run(async () => {
                        const rows = [g.left, g.right].filter(
                          (x): x is Ex => x !== null,
                        );
                        await Promise.all(
                          rows.map((x) => api.removeExercise(x.id)),
                        );
                      });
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
                onClick={() => setConfirmRemoveId(g.exercise.id)}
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
                      "RIGHT",
                    );
                    setOpen(c.id);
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
