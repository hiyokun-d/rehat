"use client";
// The dashboard's top-level sections (team request 29 Nov 2026: the single page was too full).
// - Overview: who needs attention right now (help requests, alerts, quiet patients) and nothing else.
// - Pasien: every patient (table on a laptop, cards on a phone), add / search / archive.
// - Reports: this week vs last week over all patients + each patient's 28-day movement trend.
// - Settings: account, notifications, about (the hidden Lab entry lives here, see AboutCard).
// The patient window (PatientWindow) opens on top of whichever section is showing.
import {
  Bell,
  BellOff,
  CheckCircle2,
  Info,
  LogOut,
  RefreshCw,
  UserPlus,
  UserRound,
  Users,
} from "lucide-react";
import { AnimatePresence } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AppWindow } from "@/components/fx/AppWindow";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Sheet } from "@/components/ui/Sheet";
import type { LivePeer } from "@/lib/live/protocol";
import { fmtAgo, type OverviewRow } from "./_lib/api";
import { WeekTotals } from "./DesktopHome";
import { AddPatient } from "./HomeParts";
import { PatientView } from "./LazyPatientView";
import { MobileHome, Summary } from "./MobileHome";
import type { Tab } from "./PatientView";
import { TrendCard } from "./TrendCard";

/**
 * Quick "+ Pasien" in the header, on every section: a sheet with the add-patient form. After
 * adding, the new patient opens on Program so the therapist can set limits right away.
 * Shortcut: press N anywhere outside a text field.
 */
export function QuickAddPatient({
  onCreated,
}: {
  onCreated: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (
        e.key.toLowerCase() !== "n" ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        t?.closest("input, textarea, select, [contenteditable]") ||
        document.querySelector('[aria-modal="true"]')
      )
        return;
      e.preventDefault();
      setOpen(true);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title="Pasien baru (N)"
        aria-label="Tambah pasien baru"
        className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full bg-primary px-3 text-sm font-semibold text-primary-fg transition-colors hover:bg-primary-hover sm:px-4"
      >
        <UserPlus size={18} aria-hidden />
        <span className="hidden sm:inline">Pasien</span>
      </button>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        label="Tambah pasien baru"
      >
        <AddPatient
          defaultOpen
          onCreated={(id) => {
            setOpen(false);
            onCreated(id);
          }}
        />
      </Sheet>
    </>
  );
}

export type Section = "overview" | "patients" | "reports" | "settings";
export const SECTIONS = [
  "overview",
  "patients",
  "reports",
  "settings",
] as const;

export function Updated({
  fetchedAt,
  fromCache,
}: {
  fetchedAt: number | null;
  fromCache?: boolean;
}) {
  return (
    <p className="flex items-center gap-1.5 text-sm text-muted">
      <RefreshCw size={14} aria-hidden />
      {fromCache ? "Data tersimpan, " : "Diperbarui "}
      {fetchedAt ? fmtAgo(new Date(fetchedAt).toISOString()) : "..."}
      {fromCache ? " (memuat terbaru...)" : " · otomatis tiap 30 detik"}
    </p>
  );
}

export function OverviewSection({
  name,
  rows,
  onOpen,
  onChanged,
  goPatients,
  fetchedAt,
  fromCache,
}: {
  name: string;
  rows: OverviewRow[];
  onOpen: (id: string, tab?: Tab) => void;
  onChanged: () => void;
  goPatients: () => void;
  fetchedAt: number | null;
  fromCache: boolean;
}) {
  const urgent = rows.filter((r) => r.flags.some((f) => f.level !== "info"));
  return (
    <div className="space-y-5">
      <Summary rows={rows} onOpen={onOpen} />
      <div className="flex items-end justify-between gap-3 pt-2">
        <h2 className="text-xl font-semibold">Perlu dicek</h2>
        <Button variant="ghost" size="sm" icon={Users} onClick={goPatients}>
          Semua pasien ({rows.length})
        </Button>
      </div>
      {urgent.length === 0 ? (
        <Card>
          <div className="flex items-center gap-3">
            <CheckCircle2
              size={28}
              className="shrink-0 text-success"
              aria-hidden
            />
            <div>
              <div className="text-lg font-semibold">
                Tidak ada yang perlu dicek
              </div>
              <div className="text-base text-muted">
                Tidak ada permintaan bantuan, peringatan batas, atau pasien yang
                lama tidak latihan.
              </div>
            </div>
          </div>
        </Card>
      ) : (
        <div className="[&>ul]:grid [&>ul]:gap-3 [&>ul]:space-y-0 [&>ul>li]:h-full lg:[&>ul]:grid-cols-2">
          <MobileHome
            rows={urgent}
            onOpen={onOpen}
            onChanged={onChanged}
            split={false}
          />
        </div>
      )}
    </div>
  );
}

export function ReportsSection({
  rows,
  fetchedAt,
  onOpen,
}: {
  rows: OverviewRow[];
  fetchedAt: number | null;
  onOpen: (id: string, tab?: Tab) => void;
}) {
  const cards = rows.flatMap((r) => r.trends.map((t) => ({ r, t })));
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">
            Weekly <span className="font-normal text-muted">report</span>
          </h2>
          <p className="mt-1 text-base text-muted">
            7 hari terakhir dibanding minggu lalu, semua pasien.
          </p>
        </div>
      </div>
      <WeekTotals rows={rows} fetchedAt={fetchedAt} />

      <div className="grid gap-4 lg:grid-cols-2">
        <PerPatientBars
          title="Sesi per pasien"
          sub="7 hari · garis tipis = minggu lalu"
          rows={rows}
          now={(r) => r.sessions7}
          prev={(r) => r.sessionsPrev7}
          onOpen={onOpen}
        />
        <PerPatientBars
          title="Lewat batas per pasien"
          sub="7 hari · batas dari terapis · garis tipis = minggu lalu"
          rows={rows}
          now={(r) => r.breaches7}
          prev={(r) => r.breachesPrev7}
          tone="warning"
          onOpen={(id) => onOpen(id, "alerts")}
        />
      </div>

      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 pt-2">
        <h3 className="text-xl font-semibold">Tren gerak 28 hari</h3>
        <p className="text-sm text-muted">
          Puncak sudut per sesi · median · tren Theil–Sen (≥4 sesi) · SPARC
          (makin dekat 0 makin halus)
        </p>
      </div>
      {cards.length === 0 ? (
        <Card>
          <p className="text-base text-muted">
            Belum ada sesi terukur. Tren muncul setelah pasien latihan dengan
            sensor.
          </p>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {cards.map(({ r, t }) => (
            <TrendCard
              key={`${r.id}:${t.exercise}`}
              title={`${r.displayName} · ${t.exercise}`}
              t={t}
              onHistory={() => onOpen(r.id, "history")}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/** One horizontal bar per patient (this week), with last week as a thin marker. Click = open. */
function PerPatientBars({
  title,
  sub,
  rows,
  now,
  prev,
  tone,
  onOpen,
}: {
  title: string;
  sub: string;
  rows: OverviewRow[];
  now: (r: OverviewRow) => number;
  prev: (r: OverviewRow) => number;
  tone?: "warning";
  onOpen: (id: string) => void;
}) {
  const sorted = [...rows].sort((a, b) => now(b) - now(a));
  const max = Math.max(1, ...rows.map((r) => Math.max(now(r), prev(r))));
  return (
    <Card>
      <div className="mb-3">
        <h3 className="text-lg font-semibold">{title}</h3>
        <p className="text-sm text-muted">{sub}</p>
      </div>
      <ul className="space-y-1">
        {sorted.map((r) => (
          <li key={r.id}>
            <button
              type="button"
              onClick={() => onOpen(r.id)}
              className="grid w-full grid-cols-[minmax(0,9rem)_minmax(0,1fr)_2.5rem] items-center gap-3 rounded-lg px-2 py-1.5 text-left hover:bg-surface-2"
            >
              <span className="truncate text-sm font-medium">
                {r.displayName}
              </span>
              <span className="relative h-3 rounded-full bg-surface-2">
                <span
                  className={
                    tone === "warning" && now(r) > 0
                      ? "absolute inset-y-0 left-0 rounded-full bg-warning"
                      : "absolute inset-y-0 left-0 rounded-full bg-primary"
                  }
                  style={{ width: `${(now(r) / max) * 100}%` }}
                />
                <span
                  aria-hidden
                  className="absolute -inset-y-1 w-0.5 rounded-full bg-text/50"
                  style={{ left: `${(prev(r) / max) * 100}%` }}
                />
              </span>
              <span className="text-right text-sm font-semibold tabular-nums">
                {now(r)}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function SettingsSection({
  name,
  onSignOut,
}: {
  name: string;
  onSignOut: () => void;
}) {
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h2 className="text-3xl font-bold tracking-tight">Settings</h2>
      <Card title="Akun" icon={UserRound}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-lg font-semibold">{name}</div>
            <div className="text-sm text-muted">Perawat / terapis</div>
          </div>
          <Button variant="secondary" icon={LogOut} onClick={onSignOut}>
            Keluar
          </Button>
        </div>
      </Card>
      <NotificationsCard />
      <AboutCard />
    </div>
  );
}

function NotificationsCard() {
  const [perm, setPerm] = useState<NotificationPermission | "none">("none");
  useEffect(() => {
    setPerm("Notification" in window ? Notification.permission : "none");
  }, []);
  return (
    <Card title="Notifikasi" icon={perm === "granted" ? Bell : BellOff}>
      <p className="text-base">
        {perm === "granted"
          ? "Aktif. Permintaan bantuan pasien muncul sebagai notifikasi browser."
          : perm === "denied"
            ? "Diblokir di browser. Izinkan lewat ikon gembok di kolom alamat."
            : perm === "none"
              ? "Browser ini tidak mendukung notifikasi."
              : "Belum aktif. Permintaan bantuan hanya terlihat saat dashboard terbuka."}
      </p>
      {perm === "default" && (
        <Button
          className="mt-3"
          icon={Bell}
          onClick={async () => setPerm(await Notification.requestPermission())}
        >
          Aktifkan notifikasi
        </Button>
      )}
    </Card>
  );
}

/**
 * About. The Lab (experiments outside the main flow) is deliberately not a visible button any
 * more (team request 29 Nov 2026): tap the version line 5 times to reveal it, like Android's
 * developer options. Not a security measure, just out of the way.
 */
function AboutCard() {
  const [taps, setTaps] = useState(0);
  const reset = useRef<ReturnType<typeof setTimeout>>(undefined);
  const tap = () => {
    clearTimeout(reset.current);
    setTaps((n) => n + 1);
    reset.current = setTimeout(() => setTaps((n) => (n >= 5 ? n : 0)), 1500);
  };
  return (
    <Card title="Tentang" icon={Info}>
      <button
        type="button"
        onClick={tap}
        className="block w-full cursor-default text-left text-base text-muted select-none"
      >
        Rehat · prototipe kompetisi 2026
      </button>
      <p className="mt-1 text-sm text-muted">
        Bukan alat diagnosis. Batas latihan ditentukan terapis.
      </p>
      {taps >= 5 && (
        <Link
          href="/internal/lab"
          className="mt-3 inline-flex text-base font-semibold text-primary underline"
        >
          Lab
        </Link>
      )}
    </Card>
  );
}

/** The patient window, shared by every section and both layouts. */
export function PatientWindow({
  row,
  selected,
  tab,
  me,
  origin,
  onClose,
  onChanged,
}: {
  row: OverviewRow | null;
  selected: string | null;
  tab: Tab;
  me: LivePeer | null;
  origin: string | null;
  onClose: () => void;
  onChanged: () => void;
}) {
  return (
    <AnimatePresence>
      {selected && me && (
        <AppWindow
          key={selected}
          origin={origin ?? `[data-origin="p-${selected}"]`}
          onClose={onClose}
          label={row ? `Detail ${row.displayName}` : "Detail pasien"}
        >
          <div className="mx-auto max-w-6xl px-4 pb-6 sm:px-5">
            <PatientView
              key={`${selected}:${tab}`}
              patientId={selected}
              row={row}
              me={me}
              initialTab={tab}
              onBack={onClose}
              onAlertsChanged={onChanged}
            />
          </div>
        </AppWindow>
      )}
    </AnimatePresence>
  );
}
