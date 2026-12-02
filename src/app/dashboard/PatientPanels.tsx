"use client";
// Smaller per-patient panels: history (from the server), alerts, notes, and the QR that puts a
// patient's phone online. Kept together because each is short and they share the same helpers.
import {
  BellRing,
  Check,
  ClipboardList,
  History,
  NotebookPen,
  QrCode as QrIcon,
  RefreshCw,
  ThumbsDown,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { QrCode } from "@/components/ui/QrCode";
import { Skeleton } from "@/components/ui/Skeleton";
import {
  type AlertRow,
  api,
  type DashError,
  fmtDate,
  type ReviewRow,
  type ServerBreach,
  type ServerSession,
} from "./_lib/api";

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

export function HistoryPanel({ patientId }: { patientId: string }) {
  const load = useCallback(() => api.sessions(patientId), [patientId]);
  const { data, err, reload } = useLoad(load);
  const [open, setOpen] = useState<string | null>(null);
  const [breaches, setBreaches] = useState<Record<string, ServerBreach[]>>({});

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
  return (
    <div className="space-y-4">
      <Card title="Kepatuhan 7 hari terakhir" icon={ClipboardList}>
        <p className="text-3xl font-bold tabular-nums">
          {week ? week.length : <Skeleton className="inline-block h-9 w-16" />}{" "}
          sesi
        </p>
        <p className="mt-1 text-sm text-muted">
          Jumlah sesi latihan yang tercatat dalam 7 hari terakhir. Angka ini
          menunjukkan aktivitas latihan pasien, bukan tingkat pemulihan. Evaluasi
          pemulihan tetap dilakukan oleh terapis.
        </p>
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
        {!data && !err && (
          <ul className="space-y-3" aria-label="Memuat riwayat sesi">
            {[0, 1, 2].map((i) => (
              <li key={i} className="space-y-2 py-2">
                <Skeleton className="h-5 w-2/5" />
                <Skeleton className="h-4 w-3/4" />
              </li>
            ))}
          </ul>
        )}
        {data && data.items.length === 0 && (
          <p className="text-base text-muted">
            Belum ada sesi. Sesi muncul setelah pasien selesai latihan dan
            HP-nya online.
          </p>
        )}
        <ul className="divide-y divide-border">
          {data?.items.map((s) => (
            <li key={s.id} className="py-3">
              <button
                type="button"
                className="flex w-full flex-wrap items-center justify-between gap-2 text-left"
                onClick={() => toggle(s)}
                aria-expanded={open === s.id}
              >
                <span className="text-base font-medium">
                  {fmtDate(s.startedAt)}
                </span>
                <span className="flex flex-wrap gap-2">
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
                </span>
              </button>
              {s.attempt && (
                <p className="mt-1 text-sm text-muted tabular-nums">
                  {s.attempt.reps} repetisi · puncak{" "}
                  {s.attempt.maxAngleDeg.toFixed(0)}° · kecepatan maks{" "}
                  {s.attempt.maxVelDegPerS.toFixed(0)}°/s ·{" "}
                  {Math.round(s.attempt.activeMs / 1000)} dtk aktif · jeda{" "}
                  {s.attempt.pauses} · batas v{s.envelopeVersion}
                </p>
              )}
              {open === s.id && (
                <div className="mt-2 rounded-(--radius-control) bg-surface-2 p-3 text-sm">
                  {!breaches[s.id] ? (
                    "Memuat…"
                  ) : breaches[s.id].length === 0 ? (
                    "Belum pernah lewat batas."
                  ) : (
                    <ul className="space-y-1 tabular-nums">
                      {breaches[s.id].map((b) => (
                        <li key={b.id}>
                          {fmtDate(b.occurredAt)} ·{" "}
                          {b.kind === "ANGLE" ? "sudut" : "kecepatan"}{" "}
                          {b.value.toFixed(0)} (batas {b.limit}) · {b.heldMs} ms
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

// --- alerts -----------------------------------------------------------------

export function AlertsPanel({
  patientId,
  onChange,
}: {
  patientId: string;
  onChange?: () => void;
}) {
  const load = useCallback(() => api.alerts(patientId), [patientId]);
  const { data, err, reload } = useLoad(load);
  const act = async (a: AlertRow, falseAlarm: boolean) => {
    await api.ackAlert(a.id, falseAlarm).catch(() => {});
    reload();
    onChange?.();
  };
  return (
    <Card title="Peringatan keamanan" icon={BellRing}>
      <p className="mb-3 text-sm text-muted">
        Muncul kalau ada sesi yang lewat batas dari terapis.
      </p>
      {err && <p className="text-base text-danger">{err}</p>}
      {!data && !err && (
        <ul className="space-y-3" aria-label="Memuat peringatan">
          {[0, 1].map((i) => (
            <li
              key={i}
              className="space-y-2 rounded-(--radius-control) border border-border p-3"
            >
              <Skeleton className="h-5 w-1/3" />
              <Skeleton className="h-4 w-3/4" />
            </li>
          ))}
        </ul>
      )}
      {data?.length === 0 && (
        <p className="text-base text-muted">Belum ada peringatan.</p>
      )}
      <ul className="space-y-3">
        {data?.map((a) => (
          <li
            key={a.id}
            className="rounded-(--radius-control) border border-border p-3"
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
                {a.status === "PENDING"
                  ? `Belum ditangani · ${a.level}`
                  : a.status === "FALSE_ALARM"
                    ? "Alarm salah"
                    : "Sudah dilihat"}
              </Badge>
            </div>
            {a.breachEvent && (
              <p className="mt-1 text-sm tabular-nums">
                {a.breachEvent.kind === "ANGLE" ? "Sudut" : "Kecepatan"}{" "}
                {a.breachEvent.value.toFixed(0)} lewat batas{" "}
                {a.breachEvent.limit}, selama {a.breachEvent.heldMs} ms
              </p>
            )}
            {a.status === "PENDING" && (
              <div className="mt-2 flex flex-wrap gap-2">
                <Button size="sm" icon={Check} onClick={() => act(a, false)}>
                  Sudah saya lihat
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  icon={ThumbsDown}
                  onClick={() => act(a, true)}
                >
                  Alarm ini salah
                </Button>
              </div>
            )}
          </li>
        ))}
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
          className="w-full rounded-(--radius-control) border-2 border-border bg-surface p-3 text-base focus:border-primary focus:outline-none"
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
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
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
        <div className="mt-3 flex flex-wrap items-center gap-4">
          <div className="rounded-xl bg-white p-2">
            <QrCode value={link.url} size={148} label="QR masuk HP pasien" />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-sm text-muted">
              Scan QR Code ini menggunakan HP pasien. Jika tidak bisa memindai,
              masukkan kode berikut pada halaman latihan di HP pasien.
            </p>
            <div className="font-mono text-2xl font-semibold tracking-widest tabular-nums select-all">
              {link.code}
            </div>
            <p className="text-xs text-muted">
              Maksimal {MAX_PHONES} perangkat dapat terhubung ke satu sesi
              latihan. Jangan bagikan kode ini kepada orang lain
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
        <div
          className="mt-3 h-[164px] animate-pulse rounded-xl bg-surface"
          aria-busy={busy}
        />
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
        <li>Pilih HP dipasang di mana (bicep, forearm, dll.).</li>
      </ol>
      <p className="mb-3 text-sm text-muted">
        Satu QR atau kode bisa dipakai buat {MAX_PHONES} HP pasien yang sama
        (misal bicep + forearm), berlaku 10 menit.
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
