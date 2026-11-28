"use client";
// Taking a patient off the work list without deleting anything.
//
// Four ways out of the programme (finished and exercising alone, transferred, stopped, deceased)
// plus "back to active". Records stay: sessions, safety events and notes are part of the care
// history. "Meninggal dunia" is handled quietly: grey, no celebration animation, plain words.
// After a change the dashboard refreshes through one window event, so the list, the archive and
// the watch room stay in step without passing callbacks through every layer.
import {
  Archive,
  ArchiveRestore,
  ArrowRightLeft,
  ChevronDown,
  CirclePause,
  Eye,
  Flower2,
  type LucideIcon,
  Sprout,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useState } from "react";
import { AppWindow } from "@/components/fx/AppWindow";
import { cine, morph } from "@/components/fx/springs";
import { Button, useAction } from "@/components/ui/Button";
import { useIsland } from "@/components/ui/Screen";
import { cn } from "@/lib/cn";
import type { LivePeer } from "@/lib/live/protocol";
import {
  type ArchivedRow,
  api,
  type CareStatus,
  type CareStatusInfo,
  type DashError,
  fmtDate,
} from "./_lib/api";
import { PatientView } from "./LazyPatientView";
import { watch } from "./watch/store";

export const PATIENTS_CHANGED = "rehat:patients-changed";
const changed = () => window.dispatchEvent(new Event(PATIENTS_CHANGED));

type Out = Exclude<CareStatus, "ACTIVE">;
export const CARE: Record<
  Out,
  { label: string; desc: string; icon: LucideIcon; cls: string }
> = {
  SELF_MANAGED: {
    label: "Selesai, latihan mandiri",
    desc: "Program selesai. Pasien boleh tetap latihan sendiri, tanpa dipantau perawat.",
    icon: Sprout,
    cls: "bg-success-soft text-success",
  },
  TRANSFERRED: {
    label: "Pindah / dirujuk",
    desc: "Dirawat di tempat lain.",
    icon: ArrowRightLeft,
    cls: "bg-primary/10 text-primary",
  },
  STOPPED: {
    label: "Berhenti",
    desc: "Mengundurkan diri atau tidak bisa dihubungi.",
    icon: CirclePause,
    cls: "bg-warning-soft text-warning",
  },
  DECEASED: {
    label: "Meninggal dunia",
    desc: "Semua catatan disimpan. Pasien tidak muncul lagi di daftar kerja.",
    icon: Flower2,
    cls: "bg-surface-2 text-muted",
  },
};
const ORDER: Out[] = ["SELF_MANAGED", "TRANSFERRED", "STOPPED", "DECEASED"];

/** In the patient detail header: opens the "keluarkan dari program" panel. */
export function DischargePanel({
  patientId,
  name,
  info,
  onDone,
}: {
  patientId: string;
  name: string;
  info: CareStatusInfo | null;
  onDone: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState<Out | null>(null);
  const [note, setNote] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const act = useAction();
  const island = useIsland();
  const archived = info && info.careStatus !== "ACTIVE";

  const save = async (status: CareStatus) => {
    setErr(null);
    // No success burst for a death: a plain busy state, then a quiet confirmation.
    const quiet = status === "DECEASED";
    const run = () =>
      api.setCareStatus(patientId, status, note.trim() || undefined);
    try {
      if (quiet) await run();
      else await act.run(run);
      if (status !== "ACTIVE") watch.remove(patientId);
      island(
        status === "ACTIVE"
          ? {
              tone: "success",
              icon: ArchiveRestore,
              title: `${name} aktif lagi`,
              ms: 1800,
            }
          : {
              tone: "info",
              icon: Archive,
              title: `${name} dipindah ke arsip`,
              sub: CARE[status as Out].label,
              ms: 2400,
            },
      );
      changed();
      setTimeout(onDone, quiet ? 0 : 700);
    } catch (x) {
      setErr((x as DashError).message);
    }
  };

  if (archived && info) {
    const m = CARE[info.careStatus as Out];
    return (
      <div
        className={cn(
          "flex flex-wrap items-center gap-3 rounded-2xl px-4 py-3",
          m.cls,
        )}
      >
        <m.icon size={20} aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">Diarsip · {m.label}</p>
          <p className="text-sm opacity-80">
            {fmtDate(info.careStatusAt)}
            {info.careStatusNote ? ` · ${info.careStatusNote}` : ""}
          </p>
        </div>
        <Button
          size="sm"
          variant="secondary"
          icon={ArchiveRestore}
          status={act.status}
          onClick={() => save("ACTIVE")}
        >
          Aktifkan lagi
        </Button>
        {err && <p className="w-full text-sm text-danger">{err}</p>}
      </div>
    );
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold text-muted hover:bg-surface-2 hover:text-text"
      >
        <Archive size={16} aria-hidden /> Keluarkan dari program
        <motion.span animate={{ rotate: open ? 180 : 0 }} transition={morph}>
          <ChevronDown size={14} aria-hidden />
        </motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0, filter: "blur(6px)" }}
            animate={{ height: "auto", opacity: 1, filter: "blur(0px)" }}
            exit={{ height: 0, opacity: 0, filter: "blur(6px)" }}
            transition={{ duration: 0.35, ease: cine }}
            className="overflow-hidden"
          >
            <div className="mt-2 space-y-3 rounded-2xl border border-border/60 bg-surface p-4">
              <p className="text-sm text-muted">
                Pasien pindah ke Arsip. Riwayat latihan dan catatan tetap
                tersimpan, dan bisa diaktifkan lagi.
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {ORDER.map((k) => {
                  const m = CARE[k];
                  const on = pick === k;
                  return (
                    <motion.button
                      key={k}
                      type="button"
                      layout
                      onClick={() => setPick(k)}
                      whileTap={{ scale: 0.97 }}
                      aria-pressed={on}
                      className={cn(
                        "flex items-start gap-3 rounded-2xl border-2 p-3 text-left transition-colors",
                        on
                          ? "border-primary bg-primary/5"
                          : "border-border/60 hover:border-primary/40",
                      )}
                    >
                      <span
                        className={cn(
                          "flex size-9 shrink-0 items-center justify-center rounded-xl",
                          m.cls,
                        )}
                      >
                        <m.icon size={18} aria-hidden />
                      </span>
                      <span>
                        <span className="block font-semibold">{m.label}</span>
                        <span className="block text-sm text-muted">
                          {m.desc}
                        </span>
                      </span>
                    </motion.button>
                  );
                })}
              </div>
              <AnimatePresence initial={false}>
                {pick && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    className="space-y-3"
                  >
                    <label className="block text-sm font-semibold">
                      Catatan singkat (opsional)
                      <input
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        maxLength={300}
                        placeholder={
                          pick === "TRANSFERRED"
                            ? "Misal: dirujuk ke RS ..."
                            : "Tanpa diagnosis"
                        }
                        className="mt-1 block h-11 w-full rounded-(--radius-control) border-2 border-border bg-surface px-3 text-base font-normal"
                      />
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant={pick === "DECEASED" ? "secondary" : "primary"}
                        icon={Archive}
                        status={pick === "DECEASED" ? undefined : act.status}
                        loading={pick === "DECEASED" ? act.busy : undefined}
                        loadingLabel="Menyimpan"
                        successLabel="Dipindah"
                        onClick={() => save(pick)}
                      >
                        {pick === "DECEASED" ? "Simpan" : "Pindahkan ke arsip"}
                      </Button>
                      <Button variant="ghost" onClick={() => setOpen(false)}>
                        Batal
                      </Button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
              {err && <p className="text-sm text-danger">{err}</p>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Bottom of the home page: archived patients, collapsed by default. */
export function ArchiveSection({ me }: { me: LivePeer | null }) {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<ArchivedRow[] | null>(null);
  const [view, setView] = useState<string | null>(null);
  const load = useCallback(() => {
    api
      .archived()
      .then(setRows)
      .catch(() => setRows([]));
  }, []);
  useEffect(() => {
    load();
    window.addEventListener(PATIENTS_CHANGED, load);
    return () => window.removeEventListener(PATIENTS_CHANGED, load);
  }, [load]);
  if (!rows || rows.length === 0) return null;

  return (
    <section className="rounded-(--radius-card) border border-border/60 bg-surface/70">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center gap-3 px-5 py-4 text-left"
      >
        <span className="flex size-9 items-center justify-center rounded-xl bg-surface-2 text-muted">
          <Archive size={18} aria-hidden />
        </span>
        <span className="flex-1">
          <span className="block font-semibold">Arsip</span>
          <span className="block text-sm text-muted">
            {rows.length} pasien di luar program
          </span>
        </span>
        <motion.span animate={{ rotate: open ? 180 : 0 }} transition={morph}>
          <ChevronDown size={18} aria-hidden />
        </motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.ul
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.35, ease: cine }}
            className="overflow-hidden px-3 pb-3"
          >
            {rows.map((r) => {
              const m = CARE[r.careStatus as Out] ?? CARE.STOPPED;
              return (
                <li
                  key={r.id}
                  data-origin={`a-${r.id}`}
                  className="flex flex-wrap items-center gap-3 rounded-2xl px-2 py-2.5 hover:bg-surface-2"
                >
                  <span
                    className={cn(
                      "flex size-8 items-center justify-center rounded-lg",
                      m.cls,
                    )}
                  >
                    <m.icon size={16} aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{r.displayName}</span>
                    <span className="block truncate text-sm text-muted">
                      {m.label} · {fmtDate(r.careStatusAt)}
                      {r.careStatusNote ? ` · ${r.careStatusNote}` : ""}
                    </span>
                  </span>
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={Eye}
                    onClick={() => setView(r.id)}
                  >
                    Lihat
                  </Button>
                </li>
              );
            })}
          </motion.ul>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {view && me && (
          <AppWindow
            key={view}
            origin={`[data-origin="a-${view}"]`}
            onClose={() => setView(null)}
            label="Detail pasien (arsip)"
          >
            <div className="px-4 pb-6 sm:px-5">
              <PatientView
                patientId={view}
                me={me}
                initialTab="history"
                onBack={() => setView(null)}
                onAlertsChanged={load}
              />
            </div>
          </AppWindow>
        )}
      </AnimatePresence>
    </section>
  );
}
