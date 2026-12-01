"use client";
// Nurse / therapist at a laptop: every number for every patient in one table, sortable (the
// "Pasien" section). Clicking a row opens the patient window (PatientWindow in Sections.tsx).
// WeekTotals = the all-patient tiles shown in the "Reports" section.
//
// Columns are grouped so adherence (did they exercise) never sits under a "progress" heading:
// AKTIVITAS (counts) | KEAMANAN (breaches vs therapist limits) | GERAK (descriptive movement).
import {
  CalendarCheck,
  CheckCircle2,
  ChevronRight,
  HeartHandshake,
  RefreshCw,
  ShieldAlert,
  Timer,
  Users,
} from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { Fan } from "@/components/fx/Fan";
import { Card } from "@/components/ui/Card";
import { cn } from "@/lib/cn";
import { fmtAgo, type OverviewRow } from "./_lib/api";
import { CaregiverLine } from "./CaregiverLine";
import { StatTile } from "./HomeParts";
import { Days7, FlagList, TrendArrow } from "./OverviewParts";
import type { Tab } from "./PatientView";
import { WatchButton } from "./watch/WatchLayer";

type SortKey = "priority" | "name" | "last" | "sessions7" | "breaches7";

const sorters: Record<SortKey, (a: OverviewRow, b: OverviewRow) => number> = {
  priority: (a, b) => b.priority - a.priority,
  name: (a, b) => a.displayName.localeCompare(b.displayName),
  last: (a, b) => (b.daysSinceLast ?? 999) - (a.daysSinceLast ?? 999),
  sessions7: (a, b) => a.sessions7 - b.sessions7,
  breaches7: (a, b) => b.breaches7 - a.breaches7,
};

export function DesktopHome({
  rows,
  selected,
  onOpen,
}: {
  rows: OverviewRow[];
  selected: string | null;
  onOpen: (id: string, tab?: Tab) => void;
}) {
  const [sort, setSort] = useState<SortKey>("priority");
  const sorted = useMemo(() => [...rows].sort(sorters[sort]), [rows, sort]);
  // Each label says who ends up on top, in plain words (mixed Indonesian/English is fine).
  const SORTS: [SortKey, string][] = [
    ["priority", "Prioritas"],
    ["breaches7", "Sering lewat batas"],
    ["last", "Lama nggak latihan"],
    ["sessions7", "Jarang latihan"],
    ["name", "Nama A–Z"],
  ];
  const _Group = ({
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
      <Card className="p-0" title={undefined}>
        {/* Sort bar (replaces tiny clickable headers). */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-border px-4 py-3">
          <span className="mr-1 text-sm text-muted">Sort:</span>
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
          {/* One plain line per patient. Each column answers one question:
              who / what to check / did they exercise / did they go past the limits / how far
              does the arm go. Everything else (done vs cannot, minutes, SPARC...) is in the
              patient's Overview, one click away. */}
          <table className="w-full min-w-[960px] border-collapse text-base">
            <thead>
              <tr className="border-b border-border text-left text-sm text-muted">
                <th scope="col" className="px-5 py-3 font-medium">
                  Pasien
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Perlu dicek
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Latihan minggu ini
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Lewat batas terapis
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Sudut terakhir
                </th>
                <th scope="col" className="w-12 px-2 py-3">
                  <span className="sr-only">Buka</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((r, i) => {
                const urgent = r.openHelp.length > 0 || r.pendingAlerts > 0;
                const t = r.trends[0];
                return (
                  <motion.tr
                    key={r.id}
                    layout="position"
                    data-origin={`p-${r.id}`}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.3,
                      ease: [0.16, 1, 0.3, 1],
                      delay: Math.min(i, 10) * 0.03,
                    }}
                    onClick={() => onOpen(r.id)}
                    className={cn(
                      "group cursor-pointer border-b border-border/70 align-middle transition-none last:border-b-0 hover:bg-surface-2",
                      selected === r.id && "bg-primary-soft",
                    )}
                  >
                    {/* Who */}
                    <td className="relative px-5 py-3.5">
                      {urgent && (
                        <span
                          aria-hidden
                          className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-danger"
                        />
                      )}
                      <div className="flex items-center gap-3">
                        <span
                          aria-hidden
                          className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-soft font-bold text-primary"
                        >
                          {r.displayName.trim().charAt(0).toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <div className="max-w-[14rem] truncate font-semibold">
                            {r.displayName}
                          </div>
                          <div className="text-sm text-muted">
                            {r.lastSessionAt
                              ? `Latihan ${fmtAgo(r.lastSessionAt)}`
                              : "Belum pernah latihan"}
                          </div>
                          <CaregiverLine
                            caregivers={r.caregivers}
                            className="mt-0.5 max-w-[14rem]"
                          />
                        </div>
                      </div>
                    </td>

                    {/* What to check: the most important flag only */}
                    <td className="px-4 py-3.5">
                      {r.flags.length === 0 ? (
                        <span className="inline-flex items-center gap-1.5 text-sm font-medium text-success">
                          <CheckCircle2 size={16} aria-hidden /> Aman
                        </span>
                      ) : (
                        <div className="flex max-w-[18rem] flex-wrap items-center gap-1.5">
                          <FlagList flags={r.flags.slice(0, 1)} />
                          {r.flags.length > 1 && (
                            <span className="text-sm text-muted">
                              +{r.flags.length - 1}
                            </span>
                          )}
                        </div>
                      )}
                    </td>

                    {/* Did they exercise */}
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-3">
                        <Days7 days={r.days7} />
                        <div className="leading-tight">
                          <div>
                            <span className="text-lg font-semibold tabular-nums">
                              {r.sessions7}
                            </span>{" "}
                            <span className="text-sm text-muted">sesi</span>
                          </div>
                          <Delta now={r.sessions7} prev={r.sessionsPrev7} />
                        </div>
                      </div>
                    </td>

                    {/* Past the therapist's limits */}
                    <td className="px-4 py-3.5">
                      <div className="leading-tight">
                        <span
                          className={cn(
                            "text-lg font-semibold tabular-nums",
                            r.breaches7 > 0 && "text-warning",
                          )}
                        >
                          {r.breaches7}
                        </span>{" "}
                        <span className="text-sm text-muted">kali</span>
                        <Delta
                          now={r.breaches7}
                          prev={r.breachesPrev7}
                          upIsBad
                        />
                      </div>
                    </td>

                    {/* How far the arm goes */}
                    <td className="px-4 py-3.5">
                      {t ? (
                        <div className="leading-tight">
                          <span className="text-lg font-semibold tabular-nums">
                            {t.latestMaxDeg ?? "–"}°
                          </span>
                          <div className="flex items-center gap-1.5 whitespace-nowrap text-xs text-muted">
                            {t.exercise} ·{" "}
                            <TrendArrow slope={t.slopeDegPerWeek} />
                          </div>
                        </div>
                      ) : (
                        <span className="text-sm text-muted">Belum ada</span>
                      )}
                    </td>

                    <td className="px-2 py-3.5">
                      <div className="flex items-center justify-end gap-1">
                        <WatchButton
                          id={r.id}
                          name={r.displayName}
                          className="h-8 px-2 text-xs opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
                        />
                        <ChevronRight
                          size={20}
                          className="text-muted"
                          aria-hidden
                        />
                      </div>
                    </td>
                  </motion.tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

/** Totals over all patients, this week vs last week (Reports section). Counts, not recovery. */
export function WeekTotals({
  rows,
  fetchedAt,
}: {
  rows: OverviewRow[];
  fetchedAt: number | null;
}) {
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
  return (
    <Fan
      className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6"
      axis="x"
    >
      <StatTile
        key="p"
        icon={Users}
        value={rows.length}
        label="Pasien"
        sub="punyamu"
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
        value={fetchedAt ? fmtAgo(new Date(fetchedAt).toISOString()) : "…"}
        label="Data diperbarui"
        sub="otomatis tiap 30 detik"
      />
    </Fan>
  );
}

/** "minggu lalu 3" with an arrow; for breaches, more is shown in warning colour. */
function Delta({
  now,
  prev,
  upIsBad,
}: {
  now: number;
  prev: number;
  upIsBad?: boolean;
}) {
  return (
    <div
      className={cn(
        "whitespace-nowrap text-xs tabular-nums",
        upIsBad && now > prev ? "text-warning" : "text-muted",
      )}
    >
      minggu lalu: {prev}
    </div>
  );
}

function _Mini({ label, value }: { label: string; value: number }) {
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
