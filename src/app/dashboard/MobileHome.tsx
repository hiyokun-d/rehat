"use client";
// Patient cards (phone "Pasien" section, and the "Perlu dicek" list on Overview): most urgent first (src/lib/care/triage.ts).
// Each card answers, without opening anything: who, what needs checking, when they last
// exercised, how the week went, and the latest movement numbers. One tap for the common actions:
// close a help request, send a message, show the QR to connect phones, open details.
// Plain Indonesian, big targets, no tables.
import {
  Activity,
  CalendarX,
  ChevronRight,
  HandHelping,
  MessageCircle,
  QrCode,
  ShieldAlert,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { Fan } from "@/components/fx/Fan";
import { Button, useAction } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useIsland } from "@/components/ui/Screen";
import { Sheet } from "@/components/ui/Sheet";
import { api, fmtAgo, type OverviewRow } from "./_lib/api";
import { CaregiverLine } from "./CaregiverLine";
import { StatTile } from "./HomeParts";
import { MessagePanel } from "./MessagePanel";
import { Days7, FlagList, Num, TrendArrow } from "./OverviewParts";
import type { Tab } from "./PatientView";
import { WatchButton } from "./watch/WatchLayer";

type SummaryKey = "help" | "alerts" | "quiet" | "today";

const SUMMARY_TITLE: Record<SummaryKey, string> = {
  help: "Meminta bantuan",
  alerts: "Peringatan batas belum dicek",
  quiet: "3+ hari tanpa latihan",
  today: "Latihan hari ini",
};

function summaryDetail(key: SummaryKey, r: OverviewRow): string {
  if (key === "help")
    return `${r.openHelp.length} minta bantuan, belum dibalas`;
  if (key === "alerts")
    return `${r.pendingAlerts} peringatan batas belum dicek`;
  if (key === "quiet")
    return r.daysSinceLast === null
      ? "Belum pernah latihan"
      : `${r.daysSinceLast} hari tanpa latihan`;
  return `${r.days7[0]} sesi dalam 24 jam terakhir`;
}

export function Summary({
  rows,
  onOpen,
}: {
  rows: OverviewRow[];
  onOpen: (id: string, tab?: Tab) => void;
}) {
  const [active, setActive] = useState<SummaryKey | null>(null);
  const groups: Record<SummaryKey, OverviewRow[]> = {
    help: rows.filter((r) => r.openHelp.length),
    alerts: rows.filter((r) => r.pendingAlerts > 0),
    quiet: rows.filter((r) => r.daysSinceLast === null || r.daysSinceLast >= 3),
    today: rows.filter((r) => r.days7[0] > 0),
  };
  const picked = active ? groups[active] : [];
  const openTile = (key: SummaryKey) => setActive(key);
  const pick = (id: string) => {
    setActive(null);
    onOpen(id);
  };
  return (
    <>
      <Fan className="grid grid-cols-2 gap-3 lg:grid-cols-4" axis="x">
        <StatTile
          key="help"
          icon={HandHelping}
          value={groups.help.length}
          label="Minta bantuan"
          sub={
            groups.help.length
              ? "Buka pasiennya sekarang"
              : "Nggak ada yang nunggu"
          }
          tone={groups.help.length ? "danger" : undefined}
          pulse={groups.help.length > 0}
          onClick={() => openTile("help")}
        />
        <StatTile
          key="alerts"
          icon={ShieldAlert}
          value={groups.alerts.reduce((a, r) => a + r.pendingAlerts, 0)}
          label="Peringatan batas"
          sub="belum dicek, batas dari terapis"
          tone={groups.alerts.length ? "danger" : undefined}
          onClick={() => openTile("alerts")}
        />
        <StatTile
          key="quiet"
          icon={CalendarX}
          value={groups.quiet.length}
          label="3+ hari tanpa latihan"
          sub="hubungi, tanya kabarnya"
          tone={groups.quiet.length ? "warning" : undefined}
          onClick={() => openTile("quiet")}
        />
        <StatTile
          key="today"
          icon={Activity}
          value={`${groups.today.length}/${rows.length}`}
          label="Latihan hari ini"
          sub="pasien yang sudah latihan"
          tone={
            rows.length && groups.today.length === rows.length
              ? "success"
              : undefined
          }
          onClick={() => openTile("today")}
        />
      </Fan>

      <Sheet
        open={active !== null}
        onClose={() => setActive(null)}
        label="Daftar pasien menurut kategori"
        title={active ? SUMMARY_TITLE[active] : ""}
        className="max-w-md"
      >
        {picked.length === 0 ? (
          <p className="px-3 py-4 text-base text-muted">
            Nggak ada pasien di sini.
          </p>
        ) : (
          <ul className="space-y-2">
            {picked.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => pick(r.id)}
                  className="flex w-full items-center justify-between gap-3 rounded-(--radius-control) p-3 text-left hover:bg-surface-2"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">
                      {r.displayName}
                    </span>
                    <span className="block text-sm text-muted">
                      {active ? summaryDetail(active, r) : ""}
                    </span>
                  </span>
                  <ChevronRight
                    size={18}
                    className="shrink-0 text-muted"
                    aria-hidden
                  />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Sheet>
    </>
  );
}

export function MobileHome({
  rows,
  onOpen,
  onChanged,
  split = true,
}: {
  rows: OverviewRow[];
  onOpen: (id: string, tab?: Tab) => void;
  onChanged: () => void;
  /** Headings "Cek dulu" / "Pasien lain". Off when the list is already only urgent patients. */
  split?: boolean;
}) {
  // "Cek dulu" = anything high or medium (help, alerts, inactivity, breach rise, cannot-do).
  const urgent = rows.filter((r) => r.flags.some((f) => f.level !== "info"));
  const rest = rows.filter((r) => !urgent.includes(r));
  if (!split)
    return <PatientList rows={rows} onOpen={onOpen} onChanged={onChanged} />;
  return (
    <div className="space-y-4">
      {urgent.length > 0 && (
        <h2 className="pt-1 text-lg font-semibold">Cek dulu</h2>
      )}
      <PatientList rows={urgent} onOpen={onOpen} onChanged={onChanged} />
      {rest.length > 0 && (
        <h2 className="pt-2 text-lg font-semibold text-muted">
          {urgent.length ? "Pasien lain" : "Semua pasien"}
        </h2>
      )}
      <PatientList rows={rest} onOpen={onOpen} onChanged={onChanged} />
    </div>
  );
}

/** Re-orders animate (layout), so the nurse sees a patient move up when something changes. */
function PatientList({
  rows,
  onOpen,
  onChanged,
}: {
  rows: OverviewRow[];
  onOpen: (id: string, tab?: Tab) => void;
  onChanged: () => void;
}) {
  return (
    <ul className="space-y-3">
      <AnimatePresence initial={false}>
        {rows.map((r, i) => (
          <motion.li
            key={r.id}
            data-origin={`p-${r.id}`}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.25, delay: Math.min(i, 8) * 0.04 }}
          >
            <PatientCard row={r} onOpen={onOpen} onChanged={onChanged} />
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}

function PatientCard({
  row: r,
  onOpen,
  onChanged,
}: {
  row: OverviewRow;
  onOpen: (id: string, tab?: Tab) => void;
  onChanged: () => void;
}) {
  const [msg, setMsg] = useState(false);
  const ack = useAction();
  const island = useIsland();
  const help = r.openHelp[0];
  const urgent = help || r.pendingAlerts > 0;
  return (
    <Card
      tone={urgent ? "danger" : undefined}
      className="flex h-full flex-col transition-shadow hover:shadow-lg"
    >
      <button
        type="button"
        onClick={() => onOpen(r.id)}
        className="flex w-full items-start gap-2 text-left"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-xl font-semibold">{r.displayName}</span>
          <span className="block text-base text-muted">
            Latihan terakhir {fmtAgo(r.lastSessionAt)}
          </span>
          <CaregiverLine caregivers={r.caregivers} className="mt-0.5" />
        </span>
        <ChevronRight size={24} className="mt-1 text-muted" aria-hidden />
      </button>

      <div className="mt-2 flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <FlagList flags={r.flags} max={3} />
        </div>
        <WatchButton id={r.id} name={r.displayName} />
      </div>

      {help && (
        <motion.div
          className="mt-3 rounded-(--radius-control)"
          animate={{
            boxShadow: [
              "0 0 0 0 rgba(180,35,24,0.45)",
              "0 0 0 10px rgba(180,35,24,0)",
            ],
          }}
          transition={{ duration: 1.4, repeat: Number.POSITIVE_INFINITY }}
        >
          <Button
            className="w-full"
            variant="danger"
            icon={HandHelping}
            status={ack.status}
            loadingLabel="Menutup"
            successLabel="Ditangani"
            onClick={() =>
              ack
                .run(() => api.ackHelp(help.id))
                .then(() => {
                  island({
                    tone: "success",
                    title: "Bantuan ditangani",
                    sub: r.displayName,
                  });
                  setTimeout(onChanged, 800);
                })
                .catch(() => {})
            }
          >
            Udah saya tangani
          </Button>
        </motion.div>
      )}

      <div className="mt-3 grid grid-cols-2 gap-3 border-t border-border pt-3 sm:grid-cols-3">
        <div className="col-span-2 sm:col-span-1">
          <div className="text-xs font-medium uppercase tracking-wide text-muted">
            7 hari
          </div>
          <Days7 days={r.days7} />
          <div className="text-xs text-muted">
            {r.sessions7} sesi (lalu {r.sessionsPrev7})
          </div>
        </div>
        <Num
          label="Menit aktif"
          value={r.activeMinutes7}
          sub={`${r.reps7} repetisi`}
        />
        <Num
          label="Lewat batas"
          value={r.breaches7}
          sub={`minggu lalu ${r.breachesPrev7}`}
          tone={r.breaches7 > r.breachesPrev7 ? "warning" : undefined}
        />
      </div>

      {r.trends.length > 0 && (
        <ul className="mt-3 space-y-1 border-t border-border pt-3 text-base">
          {r.trends.map((t) => (
            <li key={t.exercise} className="flex items-baseline gap-2">
              <span className="min-w-0 flex-1 truncate">{t.exercise}</span>
              <span className="font-semibold tabular-nums">
                {t.latestMaxDeg ?? "–"}°
              </span>
              <span className="text-sm text-muted">
                <TrendArrow slope={t.slopeDegPerWeek} />
              </span>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button
          variant="secondary"
          icon={MessageCircle}
          onClick={() => setMsg((v) => !v)}
        >
          Pesan
        </Button>
        <Button
          variant="secondary"
          icon={QrCode}
          onClick={() => onOpen(r.id, "link")}
        >
          Sambung HP
        </Button>
      </div>
      {msg && (
        <div className="mt-3">
          <MessagePanel patientId={r.id} compact />
        </div>
      )}
    </Card>
  );
}
