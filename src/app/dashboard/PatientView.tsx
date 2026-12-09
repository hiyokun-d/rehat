"use client";
import {
  ArrowLeft,
  BellRing,
  History,
  LayoutDashboard,
  LineChart,
  MessageCircle,
  QrCode,
  ShieldAlert,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useState } from "react";
import { RelayPill } from "@/components/ConnectionPills";
import { Sk } from "@/components/fx/Morph";
import { SwitchView } from "@/components/fx/SwitchView";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Tabs } from "@/components/ui/Tabs";
import { usePatientRoom } from "@/hooks/usePatientRoom";
// One patient on the dashboard. Owns the patient's live channel (patient:<id>) so every tab can
// use it: Live shows the phones, Program tells phones to re-pull limits after a save.
// Tabs (29 Nov 2026 rework, was 7 tabs that scrolled sideways): Overview · Live · Program ·
// Riwayat · Alerts · Pesan (messages to the phone + the therapist's notes, one place to write).
// "Sambung HP" (QR) is an action, so it is a header button that opens the QR panel, not a tab.
import { cn } from "@/lib/cn";
import { SEGMENTS } from "@/lib/live/placement";
import type { LivePeer } from "@/lib/live/protocol";
import { exerciseSegment } from "@/lib/rehab/defaults";
import {
  api,
  type DashError,
  type OverviewRow,
  type PatientDetail,
} from "./_lib/api";
import { DischargePanel } from "./CareStatus";
import { HelpAck } from "./HomeParts";
import { LivePanel, type PhoneLive } from "./LivePanel";
import { LiveSummary } from "./LiveSummary";
import { MessagePanel } from "./MessagePanel";
import { Days7, FlagList } from "./OverviewParts";
import {
  AlertsPanel,
  HistoryPanel,
  LinkPhonePanel,
  NotesPanel,
  QuickConnect,
} from "./PatientPanels";
import { ProgramPanel } from "./ProgramPanel";
import { TrendCard } from "./TrendCard";

/** What callers can ask to open. "notes" and "message" share a tab; "link" opens the QR panel. */
export type Tab =
  | "overview"
  | "live"
  | "message"
  | "program"
  | "history"
  | "alerts"
  | "notes"
  | "link";
type Shown = Exclude<Tab, "notes" | "link">;

const TAB_ORDER = [
  "overview",
  "live",
  "program",
  "history",
  "alerts",
  "message",
] as const;

export function PatientView({
  patientId,
  me,
  onBack,
  onAlertsChanged,
  initialTab = "live",
  row,
}: {
  initialTab?: Tab;
  /** The work-list row (flags, help requests, trends) for the Overview tab. */
  row?: OverviewRow | null;
  patientId: string;
  me: LivePeer;
  onBack: () => void;
  onAlertsChanged: () => void;
}) {
  const [tab, setTab] = useState<Shown>(
    initialTab === "notes"
      ? "message"
      : initialTab === "link"
        ? "overview"
        : initialTab,
  );
  const [showLink, setShowLink] = useState(initialTab === "link");
  const [detail, setDetail] = useState<PatientDetail | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [repliedHelp, setRepliedHelp] = useState(false);
  const [handledNotice, setHandledNotice] = useState(false);
  const openHelpList = row?.openHelp ?? [];
  const activeHelp = openHelpList[0] ?? null;
  useEffect(() => {
    if (!activeHelp) setRepliedHelp(false);
  }, [activeHelp]);

  const reload = useCallback(
    () =>
      api
        .patient(patientId)
        .then(setDetail)
        .catch((x) => setErr((x as DashError).message)),
    [patientId],
  );
  useEffect(() => {
    setDetail(null);
    reload();
  }, [reload]);

  // Shared with watch tiles and the island's live activity (one channel per patient).
  const live = usePatientRoom(patientId, me);
  const phones = live.phones;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <Button variant="ghost" size="sm" icon={ArrowLeft} onClick={onBack}>
            Pasien
          </Button>
          <h2 className="min-w-0 flex-1 truncate text-xl font-semibold sm:text-2xl">
            {detail ? detail.patient.displayName : <Sk className="h-8 w-40" />}
          </h2>
          <div className="sm:hidden">
            <RelayPill
              state={
                live.state === "open"
                  ? "open"
                  : live.state === "error"
                    ? "error"
                    : live.state === "off"
                      ? "off"
                      : "connecting"
              }
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {detail && (
            <DischargePanel
              patientId={patientId}
              name={detail.patient.displayName}
              info={detail.patient}
              onDone={onBack}
            />
          )}
          <Button
            variant={showLink ? "primary" : "secondary"}
            size="sm"
            icon={showLink ? X : QrCode}
            onClick={() => setShowLink((v) => !v)}
            aria-expanded={showLink}
            aria-label="Sambung HP"
          >
            Sambung HP
          </Button>
          <div className="hidden sm:block">
            <RelayPill
              state={
                live.state === "open"
                  ? "open"
                  : live.state === "error"
                    ? "error"
                    : live.state === "off"
                      ? "off"
                      : "connecting"
              }
            />
          </div>
        </div>
      </div>
      {err && <p className="text-base text-danger">{err}</p>}
      {detail && (
        <DischargePanel
          as="banner"
          patientId={patientId}
          name={detail.patient.displayName}
          info={detail.patient}
          onDone={onBack}
        />
      )}

      <AnimatePresence initial={false}>
        {showLink && (
          <motion.div
            key="link"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
          >
            <LinkPhonePanel patientId={patientId} />
          </motion.div>
        )}
      </AnimatePresence>

      <Tabs<Shown>
        fill
        items={[
          { id: "overview", label: "Overview", icon: LayoutDashboard },
          { id: "live", label: "Live", icon: LineChart },
          { id: "program", label: "Program", icon: ShieldAlert },
          { id: "history", label: "Riwayat", icon: History },
          {
            id: "alerts",
            label: "Alerts",
            icon: BellRing,
            count: (row?.pendingAlerts ?? 0) + openHelpList.length,
          },
          { id: "message", label: "Pesan", icon: MessageCircle },
        ]}
        value={tab}
        onChange={setTab}
      />

      <SwitchView value={tab} order={TAB_ORDER}>
        {tab === "overview" && (
          <PatientOverview
            row={row ?? null}
            detail={detail}
            onChanged={onAlertsChanged}
            onGo={setTab}
            peers={live.peers}
            phones={phones}
          />
        )}
        {tab === "live" && (
          <LivePanel
            live={live.state}
            peers={live.peers}
            phones={phones}
            onPause={(to) => live.send("pause", to ? { to } : {})}
            onPing={(kind, to) =>
              live.send("ping", to ? { kind, to } : { kind })
            }
            patientName={detail?.patient.displayName ?? "Pasien"}
          />
        )}
        {tab === "program" && detail && (
          <ProgramPanel
            detail={detail}
            reload={reload}
            onEnvelopeSaved={() => live.send("refresh-bundle", {})}
          />
        )}
        {tab === "history" && (
          <HistoryPanel
            patientId={patientId}
            exercises={detail?.program?.exercises}
          />
        )}
        {tab === "alerts" && (
          <AlertsPanel
            patientId={patientId}
            patientName={detail?.patient.displayName ?? row?.displayName}
            openHelp={openHelpList}
            onChange={onAlertsChanged}
          />
        )}
        {tab === "message" && (
          <div className="space-y-4">
            {activeHelp ? (
              <div className="rounded-(--radius-card) border-2 border-danger/45 bg-danger-soft/35 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-base font-bold text-text">
                      {repliedHelp
                        ? "Balasan terkirim — konfirmasi kalau pasien sudah ditangani"
                        : "Pasien minta bantuan"}
                    </div>
                    <p className="text-sm text-muted">
                      {repliedHelp
                        ? "Tandai selesai biar permintaan bantuan nggak menggantung."
                        : "Balas lewat pesan di bawah, lalu tandai kalau sudah ditangani."}
                    </p>
                  </div>
                  <HelpAck
                    compact
                    id={activeHelp.id}
                    name={
                      detail?.patient.displayName ??
                      row?.displayName ??
                      "Pasien"
                    }
                    at={activeHelp.at}
                    onDone={() => {
                      setHandledNotice(true);
                      onAlertsChanged();
                    }}
                  />
                </div>
              </div>
            ) : (
              handledNotice && (
                <Alert tone="success" title="Pasien sudah ditangani">
                  Permintaan bantuan sudah ditandai selesai.
                </Alert>
              )
            )}
            <div className="grid items-start gap-4 lg:grid-cols-2">
              <MessagePanel
                patientId={patientId}
                onSent={() => {
                  if (activeHelp) setRepliedHelp(true);
                }}
              />
              <NotesPanel patientId={patientId} />
            </div>
          </div>
        )}
        {tab === "program" && !detail && (
          <div className="space-y-3">
            <Sk className="h-24" />
            <Sk className="h-64" />
          </div>
        )}
      </SwitchView>
    </div>
  );
}

/** Overview tab: what needs checking, open help requests, the week, and movement trends. */
function PatientOverview({
  row,
  detail,
  onChanged,
  onGo,
  peers,
  phones,
}: {
  row: OverviewRow | null;
  detail: PatientDetail | null;
  onChanged: () => void;
  onGo: (t: Shown) => void;
  peers: LivePeer[];
  phones: Record<string, PhoneLive>;
}) {
  const onHistory = () => onGo("history");
  if (!row)
    return (
      <div className="space-y-3">
        <Sk className="h-32" />
        <Sk className="h-48" />
      </div>
    );
  const help = row.openHelp[0];
  const urgent = !!help || row.flags.some((f) => f.level === "high");
  const caution = !urgent && row.flags.some((f) => f.level === "medium");
  return (
    <div className="space-y-4">
      {/* One full-width strip: what needs checking | the week. Urgent flags stand out clearly. */}
      <div
        className={cn(
          "grid gap-4 rounded-(--radius-card) p-5 shadow-(--shadow-card) md:grid-cols-[minmax(0,1fr)_auto] md:items-center",
          urgent
            ? "border-2 border-danger/45 bg-danger-soft/30"
            : caution
              ? "border-2 border-warning/45 bg-warning-soft/25"
              : "bg-surface",
        )}
      >
        <div className="min-w-0 space-y-3">
          <FlagList flags={row.flags} />
          {help && (
            <div className="flex flex-wrap items-center gap-3">
              <HelpAck
                compact
                id={help.id}
                name={row.displayName}
                at={help.at}
                onDone={onChanged}
              />
              <span className="text-sm text-muted">
                Permintaan bantuan masih terbuka
              </span>
            </div>
          )}
        </div>
        <div className="flex flex-col gap-4 border-t border-border pt-4 sm:flex-row sm:items-end sm:gap-6 md:border-t-0 md:border-l md:pt-0 md:pl-6">
          <div>
            <div className="text-xs font-medium uppercase text-muted">
              7 hari
            </div>
            <Days7 days={row.days7} big />
          </div>
          <dl className="grid grid-cols-3 gap-4 text-center">
            <div>
              <dt className="text-xs text-muted">Sesi</dt>
              <dd className="text-2xl font-bold tabular-nums">
                {row.sessions7}
              </dd>
              <dd className="text-xs text-muted">lalu {row.sessionsPrev7}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Menit</dt>
              <dd className="text-2xl font-bold tabular-nums">
                {row.activeMinutes7}
              </dd>
              <dd className="text-xs text-muted">{row.reps7} rep</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Lewat batas</dt>
              <dd className="text-2xl font-bold tabular-nums">
                {row.breaches7}
              </dd>
              <dd className="text-xs text-muted">lalu {row.breachesPrev7}</dd>
            </div>
          </dl>
        </div>
      </div>
      {/* The limits in force (read-only; edit on Program), then the trends. With 0-1 trends the
          limits card fills the row instead of leaving it empty. */}
      <div
        className={
          row.trends.length <= 1
            ? "grid gap-4 md:grid-cols-2"
            : "grid gap-4 md:grid-cols-2 xl:grid-cols-3"
        }
      >
        <LimitsCard
          detail={detail}
          onEdit={() => onGo("program")}
          patientId={row.id}
          live={{ peers, phones, onOpenLive: () => onGo("live") }}
        />
        {row.trends.map((t) => (
          <TrendCard key={t.exercise} t={t} onHistory={onHistory} />
        ))}
      </div>
    </div>
  );
}

/** Current safety envelope per exercise, as set by the therapist. Read-only summary. */
function LimitsCard({
  detail,
  onEdit,
  patientId,
  live,
}: {
  detail: PatientDetail | null;
  onEdit: () => void;
  patientId: string;
  live: {
    peers: LivePeer[];
    phones: Record<string, PhoneLive>;
    onOpenLive: () => void;
  };
}) {
  // A patient phone in the room: show the live summary; until then (or on request) the QR.
  const connected = live.peers.some((p) => p.role === "phone");
  const [wantQr, setWantQr] = useState(false);
  const list = detail?.program?.exercises ?? [];
  return (
    <div className="rounded-(--radius-card) bg-surface p-5 shadow-(--shadow-card)">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="text-lg font-semibold">Batas dari terapis</h3>
        <Button variant="ghost" size="sm" icon={ShieldAlert} onClick={onEdit}>
          Ubah
        </Button>
      </div>
      {!detail ? (
        <ul className="space-y-3" aria-label="Memuat batas latihan">
          {[0, 1].map((i) => (
            <li key={i} className="space-y-3 rounded-2xl bg-surface-2 p-4">
              <div className="flex items-center justify-between gap-2">
                <Sk className="h-5 w-32" />
                <Sk className="h-4 w-14" />
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[0, 1, 2].map((j) => (
                  <div key={j} className="space-y-1.5">
                    <Sk className="h-3 w-12" />
                    <Sk className="h-6 w-16" />
                  </div>
                ))}
              </div>
              <Sk className="h-4 w-3/4" />
            </li>
          ))}
        </ul>
      ) : list.length === 0 ? (
        <p className="text-base text-muted">
          Program masih kosong. Tambahin latihan di tab Program.
        </p>
      ) : (
        <ul className="space-y-3">
          {list.map((pe) => {
            const e = pe.envelope;
            const axial = SEGMENTS[exerciseSegment(pe.exercise.slug)]?.axial;
            const sideText = axial
              ? null
              : pe.side === "LEFT"
                ? "Kiri"
                : "Kanan";
            return (
              <li key={pe.id} className="rounded-2xl bg-surface-2 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">
                    {pe.exercise.name}
                    {sideText ? ` · ${sideText}` : ""}
                  </span>
                  <span className="text-xs text-muted">
                    {e ? `versi ${e.version}` : "belum diatur"}
                  </span>
                </div>
                {e ? (
                  <>
                    <dl className="mt-2 grid grid-cols-3 gap-2">
                      {(
                        [
                          ["Sudut", `${e.maxAngleDeg}°`],
                          ["Kecepatan", `${e.maxVelDegPerS}°/s`],
                          ["Durasi", `${e.debounceMs} ms`],
                        ] as const
                      ).map(([k, v]) => (
                        <div key={k}>
                          <dt className="text-xs text-muted">{k}</dt>
                          <dd className="text-xl font-bold tabular-nums">
                            {v}
                          </dd>
                        </div>
                      ))}
                    </dl>
                    <p className="mt-2 text-sm text-muted">
                      {e.targetReps != null
                        ? `Target ${e.targetReps} rep · `
                        : ""}
                      Saat lewat batas:{" "}
                      {e.onBreach === "CUE_AND_PAUSE"
                        ? "suara + jeda latihan"
                        : "peringatan suara"}
                      {e.notifyCaregiver ? " · pendamping diberi tahu" : ""}
                    </p>
                  </>
                ) : (
                  <p className="mt-1 text-sm text-warning">
                    Pasien belum bisa simpan sesi ini sebelum batasnya diisi.
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <div className="mt-3">
        {connected && !wantQr ? (
          <LiveSummary
            peers={live.peers}
            phones={live.phones}
            onOpenLive={live.onOpenLive}
            onShowQr={() => setWantQr(true)}
          />
        ) : (
          <>
            <QuickConnect patientId={patientId} />
            {connected && (
              <button
                type="button"
                onClick={() => setWantQr(false)}
                className="mt-2 text-sm font-medium text-primary"
              >
                Kembali ke ringkasan live
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
