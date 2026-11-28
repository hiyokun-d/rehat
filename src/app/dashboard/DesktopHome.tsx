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
import { Days7, FlagList, Num, TrendArrow, TrendSpark } from "./OverviewParts";
import type { Tab } from "./PatientView";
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

  const Th = ({
    k,
    children,
    className,
  }: {
    k?: SortKey;
    children: React.ReactNode;
    className?: string;
  }) => (
    <th
      scope="col"
      className={cn(
        "px-3 py-2.5 text-left text-sm font-semibold text-muted",
        className,
      )}
      aria-sort={k && sort === k ? "descending" : undefined}
    >
      {k ? (
        <button
          type="button"
          onClick={() => setSort(k)}
          className={cn("hover:text-text", sort === k && "text-text underline")}
        >
          {children}
        </button>
      ) : (
        children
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

      <Card className="overflow-x-auto p-0" title={undefined}>
        <table className="w-full min-w-[1100px] border-collapse text-base">
          <thead className="border-b border-border">
            <tr>
              <th colSpan={3} />
              <th
                colSpan={4}
                className="border-l border-border px-3 pt-3 text-left text-xs font-bold tracking-wider text-primary"
              >
                AKTIVITAS (bukan indikator pemulihan)
              </th>
              <th
                colSpan={2}
                className="border-l border-border px-3 pt-3 text-left text-xs font-bold tracking-wider text-primary"
              >
                KEAMANAN (batas terapis)
              </th>
              <th
                colSpan={1}
                className="border-l border-border px-3 pt-3 text-left text-xs font-bold tracking-wider text-primary"
              >
                GERAK (deskriptif, 28 hari)
              </th>
            </tr>
            <tr>
              <Th k="name">Pasien</Th>
              <Th k="priority">Perlu dicek</Th>
              <Th k="last">Terakhir</Th>
              <Th k="sessions7" className="border-l border-border">
                7 hari
              </Th>
              <Th>Selesai / tidak bisa / tunda</Th>
              <Th k="minutes">Menit · rep</Th>
              <Th>Pendamping</Th>
              <Th k="breaches7" className="border-l border-border">
                Lewat batas
              </Th>
              <Th>Per sesi</Th>
              <Th className="border-l border-border">
                Latihan: puncak terakhir · median · tren · SPARC
              </Th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((r) => (
              <motion.tr
                key={r.id}
                data-origin={`p-${r.id}`}
                layout="position"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                onClick={() => onOpen(r.id)}
                className={cn(
                  // Instant hover, no transition: a fading row highlight while scanning the table is distracting.
                  "cursor-pointer border-b border-border/70 align-top transition-none hover:bg-surface-2 [&>td]:py-3",
                  selected === r.id && "bg-primary-soft",
                  (r.openHelp.length > 0 || r.pendingAlerts > 0) &&
                    "border-l-4 border-l-danger",
                )}
              >
                <td className="px-2 py-2 font-semibold text-base">
                  <div className="flex flex-col items-start gap-1.5">
                    {r.displayName}
                    <WatchButton
                      id={r.id}
                      name={r.displayName}
                      className="h-7 px-2.5 text-xs"
                    />
                  </div>
                </td>
                <td className="max-w-[280px] px-2 py-2">
                  <FlagList flags={r.flags} max={2} />
                </td>
                <td className="px-2 py-2 whitespace-nowrap">
                  {fmtAgo(r.lastSessionAt)}
                  <div className="text-xs text-muted">
                    {fmtDate(r.lastSessionAt)}
                  </div>
                </td>
                <td className="border-l border-border px-2 py-2">
                  <Days7 days={r.days7} />
                  <div className="text-xs text-muted tabular-nums">
                    {r.sessions7} (lalu {r.sessionsPrev7})
                  </div>
                </td>
                <td className="px-2 py-2 tabular-nums">
                  {r.completed7} / {r.cannotDo7} / {r.postponed7}
                </td>
                <td className="px-2 py-2 tabular-nums">
                  {r.activeMinutes7} · {r.reps7}
                </td>
                <td className="px-2 py-2 tabular-nums">{r.byCaregiver7}</td>
                <td
                  className={cn(
                    "border-l border-border px-2 py-2 tabular-nums",
                    r.breaches7 > r.breachesPrev7 &&
                      "font-semibold text-warning",
                  )}
                >
                  {r.breaches7}{" "}
                  <span className="text-xs text-muted">
                    (lalu {r.breachesPrev7})
                  </span>
                </td>
                <td className="px-2 py-2 tabular-nums">
                  {r.breachRate7 ?? "–"}
                </td>
                <td className="border-l border-border px-2 py-2">
                  {r.trends.length === 0 ? (
                    <span className="text-muted">Belum ada sesi terukur</span>
                  ) : (
                    <ul className="space-y-0.5">
                      {r.trends.map((t) => (
                        <li
                          key={t.exercise}
                          className="flex gap-2 tabular-nums"
                        >
                          <span className="w-40 truncate">{t.exercise}</span>
                          <span>{t.latestMaxDeg ?? "–"}°</span>
                          <span className="text-muted">
                            {t.medianMaxDeg ?? "–"}°
                          </span>
                          <TrendArrow slope={t.slopeDegPerWeek} />
                          <span className="text-muted">
                            {t.smoothnessSparc ?? "–"}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </td>
              </motion.tr>
            ))}
          </tbody>
        </table>
        <p className="border-t border-border p-3 text-xs text-muted">
          Tren = kemiringan Theil–Sen puncak sudut per sesi (median semua
          pasangan, tahan sesi janggal; perlu ≥4 sesi). SPARC = kehalusan gerak
          (Balasubramanian 2015), makin dekat 0 makin halus. Semua angka
          deskriptif untuk membantu terapis memilih siapa yang dicek dulu; bukan
          diagnosis, bukan nilai pemulihan, tidak mengubah program. Ambang tanda
          (3 hari, 2× tidak bisa, −5°/minggu) adalah pengaturan alur kerja
          ILUSTRATIF, bukan ambang klinis.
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
            <div className="grid grid-cols-[360px_1fr] gap-5 px-5 pb-6">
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
                  <Card key={t.exercise} title={t.exercise}>
                    <TrendSpark trend={t} width={320} height={90} />
                    <div className="mt-2 grid grid-cols-2 gap-3">
                      <Num
                        label="Puncak terakhir"
                        value={`${t.latestMaxDeg ?? "–"}°`}
                      />
                      <Num
                        label="Median 28 hari"
                        value={`${t.medianMaxDeg ?? "–"}°`}
                      />
                      <Num
                        label="Tren"
                        value={
                          t.slopeDegPerWeek === null
                            ? "–"
                            : `${t.slopeDegPerWeek > 0 ? "+" : ""}${t.slopeDegPerWeek}°`
                        }
                        sub="per minggu (Theil–Sen)"
                      />
                      <Num
                        label="Kehalusan"
                        value={t.smoothnessSparc ?? "–"}
                        sub={`SPARC median · ${t.sessions} sesi`}
                      />
                    </div>
                    <p className="mt-2 text-xs text-muted">
                      Garis putus = tren Theil–Sen. Titik = puncak tiap sesi.
                    </p>
                  </Card>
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
