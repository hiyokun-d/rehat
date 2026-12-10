"use client";
// One patient on the /care list: a report at a glance before opening the full dashboard.
// Picture first (last measured session as the stickman vs the therapist's limit), then the week
// as icons, then one line about alerts. A log of what happened, never a progress score.
import { BellRing, ChevronRight, ShieldCheck, Stethoscope } from "lucide-react";
import { motion } from "motion/react";
import type { CaregiverLinks } from "@/app/api/_domain/caregiver";
import { Badge } from "@/components/ui/Badge";
import {
  dayBuckets,
  dayWord,
  exerciseInfo,
  type SessionStatus,
  ZONE_LABEL,
  ZONE_TONE,
  zoneOf,
} from "@/lib/care/explain";
import { cn } from "@/lib/cn";
import { PosePic } from "./visuals";

type Summary = NonNullable<CaregiverLinks[number]["summary"]>;

const time = (t: string | Date) =>
  new Date(t).toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  });

export function PatientCard({
  name,
  nurses,
  self,
  summary,
  onOpen,
}: {
  name: string;
  nurses?: { id: string; displayName: string }[];
  self: boolean;
  summary: Summary | null;
  onOpen: () => void;
}) {
  const now = Date.now();
  const last = summary?.last ?? null;
  const z = last ? zoneOf(last.maxAngleDeg, last.limitDeg) : "none";
  const days = dayBuckets(
    (summary?.week ?? []).map((w) => ({
      status: w.status as SessionStatus,
      startedAt: w.startedAt,
      breaches: w.breaches,
      peakRatio: null,
    })),
    now,
  );
  const alerts = summary?.alerts7 ?? 0;

  return (
    <motion.button
      type="button"
      onClick={onOpen}
      whileTap={{ scale: 0.98 }}
      className="block w-full rounded-(--radius-card) border border-border/60 bg-surface p-4 text-left shadow-(--shadow-card)"
    >
      <div className="grid grid-cols-[auto_1fr_auto] items-center gap-3">
        <div className="w-[84px]">
          <PosePic
            slug={last?.exercise.slug}
            angle={last?.maxAngleDeg ?? null}
            limit={last?.limitDeg}
            size={84}
          />
        </div>
        <div className="min-w-0">
          <div className="truncate text-lg font-semibold">
            {name}
            {self && (
              <span className="font-normal text-muted"> (akun ini)</span>
            )}
          </div>
          <div className="text-sm text-muted">
            {summary?.lastSessionAt
              ? `Terakhir latihan: ${dayWord(summary.lastSessionAt, now)} ${time(summary.lastSessionAt)}`
              : "Belum pernah latihan"}
          </div>
          {nurses && nurses.length > 0 && (
            <div className="mt-0.5 flex items-center gap-1.5 text-sm text-muted">
              <Stethoscope size={14} aria-hidden className="shrink-0" />
              <span className="truncate">
                {nurses[0].displayName}
                {nurses.length > 1 ? ` +${nurses.length - 1}` : ""}
              </span>
            </div>
          )}
          {last && (
            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-sm">
              <span className="truncate">
                {
                  exerciseInfo(
                    last.exercise.slug,
                    last.exercise.name,
                    last.side,
                  ).title
                }
              </span>
              <Badge tone={ZONE_TONE[z]}>{ZONE_LABEL[z]}</Badge>
            </div>
          )}
        </div>
        <ChevronRight className="text-muted" aria-hidden />
      </div>

      {/* This week: one dot per day. Filled = at least one done, ring = an alert that day. */}
      <div className="mt-3 grid grid-cols-7 gap-1" aria-hidden>
        {days.map((d) => (
          <div key={d.day} className="flex flex-col items-center gap-1">
            <span
              className={cn(
                "size-5 rounded-full",
                d.done > 0
                  ? "bg-success"
                  : d.postponed + d.cannot > 0
                    ? "bg-warning-soft"
                    : "bg-surface-2",
                d.breaches > 0 &&
                  "ring-2 ring-danger ring-offset-1 ring-offset-surface",
              )}
            />
            <span className="text-[10px] text-muted">
              {new Date(d.day).toLocaleDateString("id-ID", {
                weekday: "narrow",
              })}
            </span>
          </div>
        ))}
      </div>

      <div
        className={cn(
          "mt-3 flex items-center gap-2 rounded-(--radius-control) px-3 py-2 text-sm font-medium",
          alerts > 0 ? "bg-danger-soft text-danger" : "bg-surface-2 text-muted",
        )}
      >
        {alerts > 0 ? (
          <>
            <BellRing size={16} aria-hidden /> {alerts} alert minggu ini, cek
            detailnya
          </>
        ) : (
          <>
            <ShieldCheck size={16} aria-hidden /> Nggak ada alert minggu ini
          </>
        )}
      </div>
    </motion.button>
  );
}
