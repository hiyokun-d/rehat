"use client";
// Nurse / therapist at a laptop: every number for every patient in one table, sortable, plus a
// detail column with per-exercise 28-day trends and the full patient view (live, program,
// history, alerts, notes, messages, QR).
//
// Columns are grouped so adherence (did they exercise) never sits under a "progress" heading:
// AKTIVITAS (counts) | KEAMANAN (breaches vs therapist limits) | GERAK (descriptive movement).
import {
  CalendarCheck,
  HeartHandshake,
  RefreshCw,
  ShieldAlert,
  Timer,
  Users,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import { AppWindow } from "@/components/fx/AppWindow";
import { Fan } from "@/components/fx/Fan";
import { Shatter } from "@/components/fx/Shatter";
import { Card } from "@/components/ui/Card";
import { cn } from "@/lib/cn";
import type { LivePeer } from "@/lib/live/protocol";
import { fmtAgo, fmtDate, type OverviewRow } from "./_lib/api";
import { HelpAck, StatTile } from "./HomeParts";
import { PatientView } from "./LazyPatientView";
import { Summary } from "./MobileHome";
import { Days7, FlagList, TrendArrow } from "./OverviewParts";
import type { Tab } from "./PatientView";
import { TrendCard } from "./TrendCard";
import { WatchButton } from "./watch/WatchLayer";

type SortKey =
  | "priority"
  | "name"
  | "last"
  | "sessions7"
  | "minutes"
  | "breaches7"
  | "cannot";

const sorters: Record<SortKey, (a: OverviewRow, b: OverviewRow) => number> = {
  priority: (a, b) => b.priority - a.priority,
  name: (a, b) => a.displayName.localeCompare(b.displayName),
  last: (a, b) => (b.daysSinceLast ?? 999) - (a.daysSinceLast ?? 999),
  sessions7: (a, b) => a.sessions7 - b.sessions7,
  minutes: (a, b) => a.activeMinutes7 - b.activeMinutes7,
  breaches7: (a, b) => b.breaches7 - a.breaches7,
  cannot: (a, b) => b.cannotDo7 - a.cannotDo7,
};

export function DesktopHome({
  rows,
  selected,
  tab,
  onOpen,
  onClose,
  onChanged,
  me,
  fetchedAt,
  origin,
}: {
  /** Element the detail window grows from; default the table row. */
  origin?: string | null;
  rows: OverviewRow[];
  selected: string | null;
  tab: Tab;
  onOpen: (id: string, tab?: Tab) => void;
  onClose: () => void;
  onChanged: () => void;
  me: LivePeer | null;
  fetchedAt: number | null;
}) {
  const [sort, setSort] = useState<SortKey>("priority");
  const sorted = useMemo(() => [...rows].sort(sorters[sort]), [rows, sort]);
  const sel = rows.find((r) => r.id === selected) ?? null;
  const tot = useMemo(
    () => ({
      s7: rows.reduce((a, r) => a + r.sessions7, 0),
      sp: rows.reduce((a, r) => a + r.sessionsPrev7, 0),
      min: rows.reduce((a, r) => a + r.activeMinutes7, 0),
      b7: rows.reduce((a, r) => a + r.breaches7, 0),
      bp: rows.reduce((a, r) => a + r.breachesPrev7, 0),
      cg: rows.reduce((a, r) => a + r.byCaregiver7, 0),
    }),
    [rows],
  );

  const SORTS: [SortKey, string][] = [
    ["priority", "Perlu dicek"],
    ["name", "Nama"],
    ["last", "Terakhir latihan"],
    ["sessions7", "Sesi paling sedikit"],
    ["minutes", "Menit paling sedikit"],
    ["breaches7", "Lewat batas"],
    ["cannot", "Tidak bisa"],
  ];
  const Group = ({
    children,
    sub,
  }: {
    children: React.ReactNode;
    sub?: string;
  }) => (
    <th
      scope="col"
      className="px-4 py-3 text-left align-bottom text-xs font-bold uppercase tracking-wider text-muted"
    >
      {children}
      {sub && (
        <span className="mt-0.5 block font-medium normal-case tracking-normal text-muted/80">
          {sub}
        </span>
      )}
    </th>
  );

  return (
    <div className="space-y-4">
      <Summary rows={rows} />
      <Fan className="grid grid-cols-3 gap-3 xl:grid-cols-6" axis="x">
        <StatTile
          key="p"
          icon={Users}
          value={rows.length}
          label="Pasien"
          sub="milik Anda"
        />
        <StatTile
          key="s"
          icon={CalendarCheck}
          value={tot.s7}
          label="Sesi 7 hari"
          sub={`minggu lalu ${tot.sp}`}
        />
        <StatTile
          key="m"
          icon={Timer}
          value={tot.min}
          label="Menit aktif"
          sub="7 hari, semua pasien"
        />
        <StatTile
          key="c"
          icon={HeartHandshake}
          value={tot.cg}
          label="Dicatat pendamping"
          sub="sesi 7 hari"
        />
        <StatTile
          key="b"
          icon={ShieldAlert}
          value={tot.b7}
          label="Lewat batas"
          sub={`7 hari · minggu lalu ${tot.bp}`}
          tone={tot.b7 > tot.bp ? "warning" : undefined}
        />
        <StatTile
          key="d"
          icon={RefreshCw}
          value={fetchedAt ? fmtAgo(new Date(fetchedAt).toISOString()) : "..."}
          label="Data diperbarui"
          sub="otomatis tiap 30 detik"
        />
      </Fan>

      <Card className="p-0" title={undefined}>
        {/* Sort bar (replaces tiny clickable headers). */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-border px-4 py-3">
          <span className="mr-1 text-sm text-muted">Urutkan:</span>
          {SORTS.map(([k, label]) => (
            <button
              key={k}
              type="button"
              aria-pressed={sort === k}
              onClick={() => setSort(k)}
              className={cn(
                "relative rounded-full px-3 py-1 text-sm font-medium transition-colors",
                sort === k ? "text-primary-fg" : "text-muted hover:text-text",
              )}
            >
              {sort === k && (
                <motion.span
                  layoutId="desk-sort-pill"
                  className="absolute inset-0 -z-0 rounded-full bg-primary"
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                />
              )}
              <span className="relative">{label}</span>
            </button>
          ))}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1080px] table-fixed border-collapse text-base">
            <colgroup>
              <col className="w-[17%]" />
              <col className="w-[21%]" />
              <col className="w-[25%]" />
              <col className="w-[12%]" />
              <col className="w-[25%]" />
            </colgroup>
            <thead className="border-b border-border">
              <tr>
                <Group>Pasien</Group>
                <Group>Perlu dicek</Group>
                <Group sub="7 hari · bukan indikator pemulihan">
                  Aktivitas
                </Group>
                <Group sub="batas dari terapis">Keamanan</Group>
                <Group sub="deskriptif · 28 hari">Gerak</Group>
              </tr>
            </thead>
            <tbody>
              {sorted.map((r, i) => {
                const urgent = r.openHelp.length > 0 || r.pendingAlerts > 0;
                const breachUp = r.breaches7 > r.breachesPrev7;
                return (
                  <motion.tr
                    key={r.id}
                    layout="position"
                    data-origin={`p-${r.id}`}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.35,
                      ease: [0.16, 1, 0.3, 1],
                      delay: Math.min(i, 10) * 0.03,
                    }}
                    onClick={() => onOpen(r.id)}
                    className={cn(
                      // Instant hover: a fading highlight while scanning the table is distracting.
                      "group cursor-pointer border-b border-border/70 align-top transition-none last:border-b-0 hover:bg-surface-2",
                      selected === r.id && "bg-primary-soft",
                    )}
                  >
                    {/* Patient */}
                    <td className="relative px-4 py-4">
                      {urgent && (
                        <span
                          aria-hidden
                          className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-danger"
                        />
                      )}
                      <div className="flex items-start gap-3">
                        <span
                          aria-hidden
                          className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-soft text-sm font-bold text-primary"
                        >
                          {r.displayName.trim().charAt(0).toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <div className="truncate font-semibold leading-tight">
                            {r.displayName}
                          </div>
                          <div className="mt-0.5 text-sm text-muted">
                            {r.lastSessionAt
                              ? `Latihan ${fmtAgo(r.lastSessionAt)}`
                              : "Belum pernah latihan"}
                          </div>
                          {r.lastSessionAt && (
                            <div className="text-xs text-muted/80">
                              {fmtDate(r.lastSessionAt)}
                            </div>
                          )}
                          <WatchButton
                            id={r.id}
                            name={r.displayName}
                            className="mt-2 h-7 px-2.5 text-xs"
                          />
                        </div>
                      </div>
                    </td>

                    {/* Flags */}
                    <td className="px-4 py-4">
                      <FlagList flags={r.flags} max={2} compact />
                    </td>

                    {/* Activity */}
                    <td className="px-4 py-4">
                      <div className="flex items-end justify-between gap-3">
                        <Days7 days={r.days7} />
                        <div className="text-right leading-tight">
                          <span className="text-xl font-semibold tabular-nums">
                            {r.sessions7}
                          </span>{" "}
                          <span className="text-sm text-muted">sesi</span>
                          <div className="text-xs text-muted tabular-nums">
                            minggu lalu {r.sessionsPrev7}
                          </div>
                        </div>
                      </div>
                      <dl className="mt-3 grid grid-cols-3 gap-1.5">
                        <Mini label="Selesai" value={r.completed7} />
                        <Mini label="Tidak bisa" value={r.cannotDo7} />
                        <Mini label="Tunda" value={r.postponed7} />
                        <Mini label="Menit" value={r.activeMinutes7} />
                        <Mini label="Repetisi" value={r.reps7} />
                        <Mini label="Pendamping" value={r.byCaregiver7} />
                      </dl>
                    </td>

                    {/* Safety */}
                    <td className="px-4 py-4">
                      <div
                        className={cn(
                          "rounded-xl p-3",
                          r.breaches7 > 0 ? "bg-warning-soft" : "bg-surface-2",
                        )}
                      >
                        <div className="text-xs text-muted">Lewat batas</div>
                        <div
                          className={cn(
                            "text-2xl font-semibold leading-tight tabular-nums",
                            breachUp && "text-warning",
                          )}
                        >
                          {r.breaches7}
                        </div>
                        <div className="text-xs text-muted tabular-nums">
                          minggu lalu {r.breachesPrev7}
                        </div>
                        <div className="mt-1.5 border-t border-border/60 pt-1.5 text-xs text-muted tabular-nums">
                          {r.breachRate7 ?? "–"} per sesi
                        </div>
                      </div>
                    </td>

                    {/* Movement */}
                    <td className="px-4 py-4">
                      {r.trends.length === 0 ? (
                        <span className="text-sm text-muted">
                          Belum ada sesi terukur
                        </span>
                      ) : (
                        <ul className="space-y-2">
                          {r.trends.map((t) => (
                            <li
                              key={t.exercise}
                              className="rounded-xl bg-surface-2 px-3 py-2"
                            >
                              <div className="truncate text-sm font-medium">
                                {t.exercise}
                              </div>
                              <dl className="mt-1 grid grid-cols-[auto_auto_1fr_auto] items-baseline gap-x-3 text-sm tabular-nums">
                                <dt className="sr-only">Puncak terakhir</dt>
                                <dd title="Puncak sudut sesi terakhir">
                                  {t.latestMaxDeg ?? "–"}°
                                </dd>
                                <dt className="sr-only">Median</dt>
                                <dd
                                  className="text-muted"
                                  title="Median puncak 28 hari"
                                >
                                  med {t.medianMaxDeg ?? "–"}°
                                </dd>
                                <dt className="sr-only">Tren</dt>
                                <dd className="text-muted">
                                  <TrendArrow slope={t.slopeDegPerWeek} />
                                </dd>
                                <dt className="sr-only">SPARC</dt>
                                <dd
                                  className="text-muted"
                                  title="SPARC: kehalusan gerak, makin dekat 0 makin halus"
                                >
                                  {t.smoothnessSparc ?? "–"}
                                </dd>
                              </dl>
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>
                  </motion.tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="border-t border-border p-4 text-xs leading-relaxed text-muted">
          Gerak: sudut puncak sesi terakhir · median 28 hari · tren (kemiringan
          Theil–Sen, perlu ≥4 sesi) · SPARC (kehalusan gerak, Balasubramanian
          2015, makin dekat 0 makin halus). Semua angka deskriptif untuk
          membantu terapis memilih siapa yang dicek dulu; bukan diagnosis, bukan
          nilai pemulihan, tidak mengubah program. Ambang tanda (3 hari, 2×
          tidak bisa, −5°/minggu) adalah pengaturan alur kerja ILUSTRATIF, bukan
          ambang klinis.
        </p>
      </Card>

      <AnimatePresence>
        {sel && me && (
          <AppWindow
            key={sel.id}
            origin={origin ?? `[data-origin="p-${sel.id}"]`}
            onClose={onClose}
            label={`Detail ${sel.displayName}`}
          >
            <div className="grid grid-cols-[minmax(300px,360px)_minmax(0,1fr)] gap-5 px-5 pb-6">
              <div className="sticky top-2 max-h-[calc(100vh-5rem)] space-y-4 self-start overflow-y-auto pb-2">
                <Card title={`Ringkasan ${sel.displayName}`}>
                  <FlagList flags={sel.flags} />
                  <AnimatePresence>
                    {sel.openHelp.map((h) => (
                      <Shatter key={h.id} className="mt-3">
                        <HelpAck
                          id={h.id}
                          name={sel.displayName}
                          at={h.at}
                          onDone={onChanged}
                        />
                      </Shatter>
                    ))}
                  </AnimatePresence>
                  <div className="mt-3">
                    <div className="text-xs font-medium uppercase text-muted">
                      Sesi per hari (7 hari)
                    </div>
                    <Days7 days={sel.days7} big />
                  </div>
                </Card>
                {sel.trends.map((t) => (
                  <TrendCard
                    key={t.exercise}
                    t={t}
                    onHistory={() => onOpen(sel.id, "history")}
                  />
                ))}
              </div>
              <PatientView
                key={`${sel.id}:${tab}`}
                patientId={sel.id}
                me={me}
                initialTab={tab}
                onBack={onClose}
                onAlertsChanged={onChanged}
              />
            </div>
          </AppWindow>
        )}
      </AnimatePresence>
    </div>
  );
}

function Mini({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg bg-surface-2 px-2 py-1">
      <dt className="truncate text-[11px] text-muted">{label}</dt>
      <dd
        className={cn(
          "font-semibold tabular-nums leading-tight",
          value === 0 && "text-muted",
        )}
      >
        {value}
      </dd>
    </div>
  );
}
