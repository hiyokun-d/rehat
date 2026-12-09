"use client";
// Smaller per-patient panels: history (from the server), alerts, notes, and the QR that puts a
// patient's phone online. Kept together because each is short and they share the same helpers.
import {
  BellRing,
  Check,
  ChevronDown,
  ClipboardList,
  History,
  NotebookPen,
  QrCode as QrIcon,
  RefreshCw,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Sk } from "@/components/fx/Morph";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { QrCode } from "@/components/ui/QrCode";
import { cn } from "@/lib/cn";
import { exerciseSideLabel } from "@/lib/rehab/defaults";
import {
  type AlertRow,
  api,
  type DashError,
  fmtDate,
  type ReviewRow,
  type ServerBreach,
  type ServerSession,
} from "./_lib/api";
import { HelpAck } from "./HomeParts";

const STATUS_LABEL = {
  COMPLETED: "Selesai",
  CANNOT_DO: "Nggak bisa",
  POSTPONED: "Ditunda",
} as const;

function useLoad<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const reload = useCallback(() => {
    setErr(null);
    load()
      .then(setData)
      .catch((x) => setErr((x as DashError).message));
  }, [load]);
  useEffect(reload, [reload]);
  return { data, err, reload };
}

// --- history ----------------------------------------------------------------

/** Single tabular stat box used in both the 7-day strip and each session row grid. */
function MetricTile({
  label,
  value,
}: {
  label: string;
  value: string | number;
}) {
  return (
    <div className="rounded-xl border border-border/60 bg-surface px-3 py-2">
      <div className="text-xs text-muted">{label}</div>
      <div className="mt-0.5 text-sm font-semibold text-text tabular-nums">
        {value}
      </div>
    </div>
  );
}

/** Matches the card + metric-grid geometry of HistoryPanel so loading feels seamless. */
function HistorySkeleton() {
  return (
    <ul className="space-y-3" aria-label="Memuat riwayat sesi">
      {[0, 1, 2].map((i) => (
        <li
          key={i}
          className="rounded-(--radius-control) border border-border bg-surface-2/40 p-3.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sk className="h-5 w-32" />
              <Sk className="h-5 w-16 rounded-full" />
            </div>
            <div className="flex items-center gap-2">
              <Sk className="h-6 w-16 rounded-full" />
              <Sk className="h-6 w-24 rounded-full" />
              <Sk className="size-5 rounded-full" />
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {[0, 1, 2, 3, 4, 5].map((k) => (
              <Sk key={k} className="h-13 rounded-xl" />
            ))}
          </div>
        </li>
      ))}
    </ul>
  );
}

function sessionMetrics(s: ServerSession) {
  if (!s.attempt) return [];
  const { sparcMedian } = s.attempt;
  return [
    { label: "Repetisi", value: s.attempt.reps },
    {
      label: "Puncak sudut (ROM)",
      value: `${s.attempt.maxAngleDeg.toFixed(0)}°`,
    },
    {
      label: "Kehalusan (SPARC)",
      value: sparcMedian != null ? sparcMedian.toFixed(2) : "Min. 3 rep",
    },
    {
      label: "Kecepatan maks",
      value: `${s.attempt.maxVelDegPerS.toFixed(0)}°/s`,
    },
    { label: "Aktif", value: `${Math.round(s.attempt.activeMs / 1000)} dtk` },
    { label: "Jeda", value: s.attempt.pauses },
    { label: "Batas", value: `v${s.envelopeVersion}` },
  ];
}

export function HistoryPanel({
  patientId,
  exercises,
}: {
  patientId: string;
  exercises?: {
    id: string;
    side?: "LEFT" | "RIGHT";
    exercise: { slug: string; name: string };
  }[];
}) {
  const load = useCallback(() => api.sessions(patientId), [patientId]);
  const { data, err, reload } = useLoad(load);
  const [open, setOpen] = useState<string | null>(null);
  const [breaches, setBreaches] = useState<Record<string, ServerBreach[]>>({});

  const exerciseNames = useMemo(() => {
    const m = new Map<string, string>();
    for (const ex of exercises ?? [])
      m.set(ex.id, exerciseSideLabel(ex.exercise, ex.side));
    return m;
  }, [exercises]);

  const toggle = (s: ServerSession) => {
    setOpen((o) => (o === s.id ? null : s.id));
    if (!breaches[s.id])
      api
        .breaches(s.id)
        .then((r) => setBreaches((b) => ({ ...b, [s.id]: r.items })))
        .catch(() => {});
  };

  const week = data?.items.filter(
    (s) => Date.now() - new Date(s.startedAt).getTime() < 7 * 86_400_000,
  );
  const weekDone = week?.filter((s) => s.status === "COMPLETED").length ?? 0;
  const weekReps =
    week?.reduce((sum, s) => sum + (s.attempt?.reps ?? 0), 0) ?? 0;
  const weekMinutes = Math.round(
    (week?.reduce((sum, s) => sum + (s.attempt?.activeMs ?? 0), 0) ?? 0) /
      60_000,
  );

  return (
    <div className="space-y-4">
      <Card title="Kepatuhan 7 hari terakhir" icon={ClipboardList}>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 flex-1">
            <p className="text-3xl font-bold tabular-nums">
              {week ? (
                `${week.length} sesi`
              ) : (
                <Sk className="inline-block h-9 w-24 align-middle" />
              )}
            </p>
            <p className="mt-1 max-w-2xl text-sm text-muted">
              Jumlah sesi latihan yang tercatat dalam 7 hari terakhir. Angka ini
              menunjukkan aktivitas latihan pasien, bukan tingkat pemulihan.
              Evaluasi pemulihan tetap dilakukan oleh terapis.
            </p>
          </div>
          {week ? (
            <div className="grid shrink-0 grid-cols-3 gap-2 sm:min-w-[18rem]">
              <MetricTile label="Selesai" value={weekDone} />
              <MetricTile label="Repetisi" value={weekReps} />
              <MetricTile label="Waktu aktif" value={`${weekMinutes} mnt`} />
            </div>
          ) : (
            <div className="grid shrink-0 grid-cols-3 gap-2 sm:min-w-[18rem]">
              {[0, 1, 2].map((k) => (
                <Sk key={k} className="h-14 rounded-xl" />
              ))}
            </div>
          )}
        </div>
      </Card>
      <Card
        title="Riwayat sesi (server)"
        icon={History}
        actions={
          <Button variant="ghost" size="sm" icon={RefreshCw} onClick={reload}>
            Muat ulang
          </Button>
        }
      >
        {err && <p className="text-base text-danger">{err}</p>}
        {data && data.items.length > 0 && (
          <p className="mb-3 text-xs text-muted">
            Kehalusan (SPARC): makin dekat ke 0 makin halus (ideal sekitar −1,4;
            dihitung otomatis saat sesi mencapai minimal 3 repetisi).
          </p>
        )}
        {!data && !err && <HistorySkeleton />}
        {data && data.items.length === 0 && (
          <p className="text-base text-muted">
            Belum ada sesi. Sesi muncul setelah pasien selesai latihan dan
            HP-nya online.
          </p>
        )}
        <ul className="space-y-3">
          {data?.items.map((s) => {
            const exName = s.planExercise
              ? exerciseSideLabel(s.planExercise.exercise, s.planExercise.side)
              : exerciseNames.get(s.planExerciseId);
            const metrics = sessionMetrics(s);
            const isOpen = open === s.id;
            return (
              <li
                key={s.id}
                className="overflow-hidden rounded-(--radius-control) border border-border bg-surface-2/40 transition-colors hover:border-border-control hover:bg-surface-2/65"
              >
                <button
                  type="button"
                  className="w-full cursor-pointer p-3.5 text-left"
                  onClick={() => toggle(s)}
                  aria-expanded={isOpen}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-semibold">
                        {fmtDate(s.startedAt)}
                      </span>
                      {exName && <Badge tone="primary">{exName}</Badge>}
                    </span>
                    <span className="flex flex-wrap items-center gap-2">
                      <Badge
                        tone={s.status === "COMPLETED" ? "success" : "neutral"}
                      >
                        {STATUS_LABEL[s.status]}
                      </Badge>
                      <Badge>
                        {s.reportedBy === "CAREGIVER"
                          ? "oleh pendamping"
                          : "oleh pasien"}
                      </Badge>
                      <ChevronDown
                        size={16}
                        aria-hidden
                        className={cn(
                          "text-muted transition-transform duration-200",
                          isOpen && "rotate-180",
                        )}
                      />
                    </span>
                  </div>
                  {metrics.length > 0 && (
                    <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
                      {metrics.map((m) => (
                        <MetricTile
                          key={m.label}
                          label={m.label}
                          value={m.value}
                        />
                      ))}
                    </div>
                  )}
                </button>
                {isOpen && (
                  <div className="space-y-2 border-t border-border/70 bg-surface-2/60 px-3.5 py-3 text-sm">
                    {s.attempt &&
                      (s.attempt.peakCv != null ||
                        s.attempt.peakTrendDeg != null) && (
                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-muted tabular-nums">
                          {s.attempt.peakCv != null && (
                            <span>
                              Konsistensi (CV):{" "}
                              <strong className="font-semibold text-text">
                                {Math.round(s.attempt.peakCv * 100)}%
                              </strong>
                            </span>
                          )}
                          {s.attempt.peakTrendDeg != null && (
                            <span>
                              Tren dalam sesi:{" "}
                              <strong className="font-semibold text-text">
                                {s.attempt.peakTrendDeg > 0 ? "+" : ""}
                                {s.attempt.peakTrendDeg.toFixed(0)}°
                              </strong>
                            </span>
                          )}
                        </div>
                      )}
                    {!breaches[s.id] ? (
                      <output
                        className="block space-y-1.5"
                        aria-label="Memuat detail"
                      >
                        <Sk className="h-4 w-48" />
                      </output>
                    ) : breaches[s.id].length === 0 ? (
                      <p className="text-muted">Belum pernah lewat batas.</p>
                    ) : (
                      <ul className="space-y-1 tabular-nums">
                        {breaches[s.id].map((b) => (
                          <li key={b.id}>
                            {fmtDate(b.occurredAt)} ·{" "}
                            {b.kind === "ANGLE" ? "sudut" : "kecepatan"}{" "}
                            {b.value.toFixed(0)} (batas {b.limit}) · {b.heldMs}{" "}
                            ms
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}

// --- alerts -----------------------------------------------------------------

export function AlertsPanel({
  patientId,
  patientName = "Pasien",
  openHelp = [],
  onChange,
}: {
  patientId: string;
  patientName?: string;
  openHelp?: { id: string; at: string }[];
  onChange?: () => void;
}) {
  const load = useCallback(() => api.alerts(patientId), [patientId]);
  const { data, err, reload } = useLoad(load);
  const helpKey = openHelp.map((h) => h.id).join(",");
  useEffect(() => {
    if (helpKey) reload();
  }, [helpKey, reload]);
  const act = async (a: AlertRow) => {
    await api.ackAlert(a.id, false).catch(() => {});
    reload();
    onChange?.();
  };
  const rows = useMemo(() => {
    const base = data ?? [];
    const seen = new Set(base.map((a) => a.id));
    const missingHelp: AlertRow[] = openHelp
      .filter((h) => !seen.has(h.id))
      .map((h) => ({
        id: h.id,
        kind: "HELP",
        level: "L2",
        status: "PENDING",
        createdAt: h.at,
        acknowledgedAt: null,
        sessionId: null,
        breachEvent: null,
      }));
    return [...missingHelp, ...base].sort(
      (a, b) => +new Date(b.createdAt) - +new Date(a.createdAt),
    );
  }, [data, openHelp]);
  return (
    <Card title="Peringatan keamanan" icon={BellRing}>
      <p className="mb-3 text-sm text-muted">
        Log batas keamanan latihan dan permintaan bantuan dari pasien.
      </p>
      {err && <p className="text-base text-danger">{err}</p>}
      {!data && !err && rows.length === 0 && (
        <ul className="space-y-3" aria-label="Memuat peringatan">
          {[0, 1].map((i) => (
            <li
              key={i}
              className="space-y-2.5 rounded-(--radius-control) border border-border bg-surface-2/40 p-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <Sk className="h-5 w-1/3" />
                <Sk className="h-6 w-28 rounded-full" />
              </div>
              <Sk className="h-4 w-3/4" />
            </li>
          ))}
        </ul>
      )}
      {data && rows.length === 0 && (
        <p className="text-base text-muted">Belum ada peringatan.</p>
      )}
      <ul className="space-y-3">
        {rows.map((a) => {
          const isHelp = a.kind === "HELP";
          const isPendingHelp = isHelp && a.status === "PENDING";
          return (
            <li
              key={a.id}
              className={cn(
                "rounded-(--radius-control) p-3",
                isPendingHelp
                  ? "border-2 border-danger/45 bg-danger-soft/35"
                  : "border border-border",
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium">{fmtDate(a.createdAt)}</span>
                <Badge
                  tone={
                    a.status === "PENDING"
                      ? "danger"
                      : a.status === "FALSE_ALARM"
                        ? "neutral"
                        : "success"
                  }
                >
                  {isHelp
                    ? a.status === "PENDING"
                      ? "Minta bantuan · Belum ditangani"
                      : a.status === "FALSE_ALARM"
                        ? "Minta bantuan · Alarm salah (pasien)"
                        : "Minta bantuan · Sudah ditangani"
                    : a.status === "PENDING"
                      ? `Belum ditangani · ${a.level}`
                      : a.status === "FALSE_ALARM"
                        ? "Alarm salah (pasien)"
                        : "Sudah dicek"}
                </Badge>
              </div>
              {isHelp ? (
                <p className="mt-1 text-sm text-text">
                  {a.status === "FALSE_ALARM"
                    ? "Pasien membatalkan permintaan bantuan (salah pencet)."
                    : "Pasien menekan tombol bantuan di HP."}
                  {a.acknowledgedAt && a.status !== "FALSE_ALARM" && (
                    <span className="text-muted">
                      {" "}
                      · Ditangani {fmtDate(a.acknowledgedAt)}
                      {a.reason ? ` · ${a.reason}` : ""}
                    </span>
                  )}
                </p>
              ) : (
                a.breachEvent && (
                  <p className="mt-1 text-sm tabular-nums">
                    {a.breachEvent.kind === "ANGLE" ? "Sudut" : "Kecepatan"}{" "}
                    {a.breachEvent.value.toFixed(0)} lewat batas{" "}
                    {a.breachEvent.limit}, selama {a.breachEvent.heldMs} ms
                  </p>
                )
              )}
              {a.status === "PENDING" && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {isHelp ? (
                    <HelpAck
                      compact
                      id={a.id}
                      name={patientName}
                      at={a.createdAt}
                      onDone={() => {
                        reload();
                        onChange?.();
                      }}
                    />
                  ) : (
                    <Button size="sm" icon={Check} onClick={() => act(a)}>
                      Sudah dicek
                    </Button>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

// --- notes ------------------------------------------------------------------

export function NotesPanel({ patientId }: { patientId: string }) {
  const load = useCallback(() => api.reviews(patientId), [patientId]);
  const { data, err, reload } = useLoad<ReviewRow[]>(load);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    try {
      await api.addReview(patientId, text.trim());
      setText("");
      reload();
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card title="Catatan terapis" icon={NotebookPen}>
      <form onSubmit={save} className="space-y-2">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={2000}
          rows={3}
          placeholder="Misal: latihan siku lancar, minta terapis cek nyeri bahu."
          className="w-full rounded-(--radius-control) border-2 border-border-control bg-surface p-3 text-base focus:border-primary focus:outline-none"
        />
        <Button type="submit" loading={busy} disabled={!text.trim()}>
          Simpan catatan
        </Button>
      </form>
      {err && <p className="mt-2 text-base text-danger">{err}</p>}
      <ul className="mt-4 space-y-3">
        {data?.map((r) => (
          <li key={r.id} className="border-l-4 border-primary pl-3">
            <div className="text-sm text-muted">{fmtDate(r.createdAt)}</div>
            <p className="whitespace-pre-wrap text-base">{r.note}</p>
          </li>
        ))}
      </ul>
    </Card>
  );
}

// --- link a phone -----------------------------------------------------------

/** Where a phone can open this app: the public origin, or the LAN HTTPS address in dev. */
async function phoneOrigin(): Promise<string> {
  const here = location.origin;
  if (!/localhost|127\.0\.0\.1/.test(location.hostname)) return here;
  try {
    const r = await fetch("/__lan");
    const { phoneUrls } = (await r.json()) as { phoneUrls: string[] };
    return phoneUrls[0] ?? here;
  } catch {
    return here;
  }
}

/** Same as MAX_LINK_USES on the server (src/app/api/_domain/care.ts). */
const MAX_PHONES = 4;

// One sign-in QR per patient, shared by the Overview quick-QR and the "Sambung HP" panel, so both
// show the SAME code and opening a patient again reuses it. Minting is rate-limited (60/hour per
// therapist, api/patients/[id]/device-link), so a new code is only made when the old one is about
// to expire. Module memory only: a reload starts fresh, nothing is written to storage (the token is
// a sign-in key).
const linkCache = new Map<string, DeviceLink>();
type DeviceLink = { url: string; code: string; expiresAt: number };
const FRESH_MS = 60_000; // reuse a cached code while it has at least a minute left

function useDeviceLink(patientId: string, auto: boolean) {
  const [link, setLink] = useState<DeviceLink | null>(
    () => linkCache.get(patientId) ?? null,
  );
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [now, setNow] = useState(0);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const make = useCallback(async () => {
    setBusy(true);
    setErr(null);
    try {
      const [{ token, code, expiresAt }, origin] = await Promise.all([
        api.deviceLink(patientId),
        phoneOrigin(),
      ]);
      // Token in the fragment (#), not the query: fragments are never sent to servers or logs.
      const l = { url: `${origin}/phone#link=${token}`, code, expiresAt };
      linkCache.set(patientId, l);
      setLink(l);
    } catch (x) {
      setErr((x as DashError).message);
    } finally {
      setBusy(false);
    }
  }, [patientId]);

  // Auto (Overview): make one when there is none or it is about to expire, but only while the
  // page is actually visible, so a forgotten background tab does not mint codes all hour.
  const stale = !link || link.expiresAt - now < FRESH_MS;
  useEffect(() => {
    if (!auto || !stale || busy || err) return;
    if (document.visibilityState !== "visible") return;
    const cached = linkCache.get(patientId);
    if (cached && cached.expiresAt - Date.now() >= FRESH_MS) {
      setLink(cached);
      return;
    }
    make();
  }, [auto, stale, busy, err, make, patientId]);

  const left = link
    ? Math.max(0, Math.round((link.expiresAt - now) / 1000))
    : 0;
  return { link, left, busy, err, make };
}

const fmtLeft = (s: number) =>
  `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** Ready-to-scan QR on the patient Overview: nobody has to press "Buat QR" first. */
export function QuickConnect({ patientId }: { patientId: string }) {
  const { link, left, busy, err, make } = useDeviceLink(patientId, true);
  return (
    <div className="rounded-2xl bg-surface-2 p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 font-semibold">
          <QrIcon size={18} className="text-primary" aria-hidden />
          Sambungkan HP pasien
        </span>
        {link && left > 0 && (
          <span className="text-xs text-muted tabular-nums">
            {fmtLeft(left)}
          </span>
        )}
      </div>
      {link && left > 0 ? (
        <div className="mt-3 space-y-3">
          <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-[auto_minmax(0,1fr)]">
            <div className="flex shrink-0 items-center justify-center rounded-xl bg-white p-2">
              <QrCode value={link.url} size={120} label="QR masuk HP pasien" />
            </div>
            <div className="flex min-w-0 flex-col items-center justify-center rounded-xl border border-border/60 bg-surface px-2.5 py-3 text-center">
              <span className="text-xs font-medium text-muted">
                Atau masukkan kode
              </span>
              <div className="mt-1.5 font-mono text-base font-bold tracking-normal whitespace-nowrap text-text tabular-nums select-all sm:text-lg">
                {link.code}
              </div>
            </div>
          </div>
          <div className="space-y-1.5 border-t border-border/60 pt-3">
            <p className="text-sm text-muted">
              Scan QR Code ini menggunakan HP pasien. Jika tidak bisa memindai,
              masukkan kode di atas pada halaman latihan di HP pasien.
            </p>
            <p className="text-xs text-muted">
              Maksimal {MAX_PHONES} perangkat dapat terhubung ke satu sesi
              latihan. Jangan bagikan kode ini kepada orang lain.
            </p>
          </div>
        </div>
      ) : err ? (
        <div className="mt-2 space-y-2">
          <p className="text-sm text-danger">{err}</p>
          <Button size="sm" variant="secondary" icon={RefreshCw} onClick={make}>
            Coba lagi
          </Button>
        </div>
      ) : (
        <div className="mt-3 space-y-3" aria-busy={busy}>
          <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-[auto_minmax(0,1fr)]">
            <Sk className="h-[136px] w-[136px] rounded-xl bg-surface" />
            <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-border/60 bg-surface px-3 py-4">
              <Sk className="h-3.5 w-24" />
              <Sk className="h-6 w-28" />
            </div>
          </div>
          <div className="space-y-2 border-t border-border/60 pt-3">
            <Sk className="h-3.5 w-full" />
            <Sk className="h-3.5 w-4/5" />
          </div>
        </div>
      )}
    </div>
  );
}

export function LinkPhonePanel({ patientId }: { patientId: string }) {
  const { link, left, busy, err, make } = useDeviceLink(patientId, false);

  return (
    <Card title="Hubungkan HP pasien" icon={QrIcon}>
      <ol className="mb-4 list-decimal space-y-1 pl-5 text-base">
        <li>Bikin QR, lalu scan pakai kamera HP pasien.</li>
        <li>
          Kamera nggak bisa scan? Buka halaman HP Rehat dan ketik kode di bawah
          QR.
        </li>
        <li>Pilih HP dipasang di mana (Upper arm, Forearm, dll.).</li>
      </ol>
      <p className="mb-3 text-sm text-muted">
        Satu QR atau kode bisa dipakai buat {MAX_PHONES} HP pasien yang sama
        (misal Upper arm + Forearm), berlaku 10 menit.
      </p>
      {err && <p className="mb-2 text-base text-danger">{err}</p>}
      {link && left > 0 ? (
        <div className="flex flex-col items-center gap-3">
          <QrCode value={link.url} size={240} label="QR masuk HP pasien" />
          <div className="text-center">
            <div className="text-sm text-muted">atau ketik kode</div>
            <div className="font-mono text-4xl font-semibold tracking-widest tabular-nums select-all">
              {link.code}
            </div>
          </div>
          <p className="text-base tabular-nums">Berlaku {fmtLeft(left)}</p>
          <Button
            variant="secondary"
            icon={RefreshCw}
            onClick={make}
            loading={busy}
          >
            Bikin QR baru
          </Button>
        </div>
      ) : (
        <Button icon={QrIcon} onClick={make} loading={busy} size="xl">
          {link ? "QR udah kedaluwarsa, bikin lagi" : "Bikin QR"}
        </Button>
      )}
      <div className="mt-4">
        <Alert tone="info" title="Keamanan">
          QR dan kode ini = kunci masuk pasien. Jangan difoto atau dikirim ke
          grup. Kalau bocor, tunggu kedaluwarsa (10 menit) lalu bikin yang baru.
        </Alert>
      </div>
    </Card>
  );
}
