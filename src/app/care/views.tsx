"use client";
// The four caregiver sections. Design rule for every card: picture first, one plain sentence
// second, the number last (small). The reader has no medical background, so "82°" alone means
// nothing; "the arm is here, the red dashed line is the therapist's limit" does.
// The stickman is the same BodyBuddy the nurse sees, with the therapist's limit drawn on it.
import {
  Activity,
  BellRing,
  CalendarDays,
  ChartColumn,
  Check,
  ChevronRight,
  Clock,
  Gauge,
  Hand,
  OctagonAlert,
  PauseCircle,
  Radio,
  Repeat,
  Siren,
  Smartphone,
  Unplug,
  X,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotionConfig } from "motion/react";
import { useEffect, useState } from "react";
import type { CaregiverReport } from "@/app/api/_domain/caregiver";
import {
  BodyBuddy,
  type BuddyGhost,
  type BuddySegment,
} from "@/components/care/BodyBuddy";
import { QuickReport } from "@/components/care/QuickReport";
import { ZoneBar } from "@/components/care/ZoneBar";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import type { usePatientRoom } from "@/hooks/usePatientRoom";
import {
  angleSentence,
  dayBuckets,
  dayWord,
  exerciseInfo,
  minutes,
  type SessionStatus,
  STATUS_WORD,
  speedSentence,
  ZONE_LABEL,
  ZONE_TONE,
  zoneOf,
} from "@/lib/care/explain";
import { cn } from "@/lib/cn";
import {
  type Cond,
  phoneCondition,
  STALE_MS,
  worst,
} from "@/lib/live/condition";
import { drawAngle, exercisePlacement } from "@/lib/live/preview";
import {
  Legend,
  PosePic,
  SessionChart,
  SessionReplay,
  TrendLine,
} from "./visuals";

type Room = ReturnType<typeof usePatientRoom>;
type Tab = "home" | "live" | "report" | "guide";
type Sess = CaregiverReport["sessions"][number];

// --- shared bits -------------------------------------------------------------

const STATUS_ICON: Record<SessionStatus, typeof Check> = {
  COMPLETED: Check,
  CANNOT_DO: X,
  POSTPONED: Clock,
};
const STATUS_TONE: Record<SessionStatus, "success" | "neutral" | "warning"> = {
  COMPLETED: "success",
  CANNOT_DO: "neutral",
  POSTPONED: "warning",
};

const time = (t: string | Date) =>
  new Date(t).toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  });

// --- live helpers --------------------------------------------------------------

function useNow(ms = 500) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

function liveRows(room: Room, now: number) {
  const phones = room.peers.filter((p) => p.role === "phone");
  return phones.map((p) => {
    const ph = room.phones[p.deviceId];
    const st = ph?.state ?? null;
    const stale = !ph || now - ph.receivedAt > STALE_MS;
    const cond = phoneCondition(
      {
        state: st,
        receivedAt: ph?.receivedAt ?? 0,
        lastBreachAt: ph?.breaches[0]?.at ?? null,
        hasPlacement: !!p.placement,
      },
      now,
    );
    const pl = p.placement ?? exercisePlacement(st?.config.exercise);
    return { p, ph, st, stale, cond, pl };
  });
}

/** What the caregiver should read in the speech bubble, in their words. */
function caregiverBubble(c: Cond | null): string {
  switch (c?.code) {
    case "breach":
      return "Lewat batas dari terapis!";
    case "lost-while-running":
    case "sensor-lost":
      return "Nggak kepantau, cek langsung";
    case "near-limit":
      return "Mepet batas, pelan-pelan";
    case "paused":
      return "Lagi jeda";
    case "calibrating":
      return "Diam bentar, lagi siap-siap";
    case "running":
      return "Lagi latihan, aman";
    default:
      return "Belum latihan";
  }
}

// --- HOME ----------------------------------------------------------------------

/**
 * Descriptive movement change, never a recovery claim. Only used when there are enough measured
 * sessions to compare; the wording says it is movement log, not a medical judgement.
 */
function movementTrendNote(
  sessions: CaregiverReport["sessions"],
): { delta: number; limit: number } | null {
  const measured = sessions
    .filter((s) => s.attempt && s.limit?.maxAngleDeg)
    .sort((a, b) => +new Date(a.startedAt) - +new Date(b.startedAt));
  if (measured.length < 4) return null;
  const half = Math.max(2, Math.floor(measured.length / 2));
  const avg = (xs: typeof measured) =>
    xs.reduce((a, s) => a + (s.attempt?.maxAngleDeg ?? 0), 0) / xs.length;
  const delta = Math.round(
    avg(measured.slice(-half)) - avg(measured.slice(0, half)),
  );
  if (delta <= 0) return null;
  const limit = Math.round(
    measured[measured.length - 1].limit?.maxAngleDeg ?? 0,
  );
  if (!limit) return null;
  return { delta, limit };
}

export function HomeView({
  name,
  report,
  room,
  go,
}: {
  name: string;
  report: CaregiverReport | null;
  room: Room;
  go: (t: Tab) => void;
}) {
  const now = useNow(1000);
  const rows = liveRows(room, now);
  const running = rows.find((r) => r.st?.phase === "running" && !r.stale);
  const top = worst(rows.map((r) => r.cond.primary));
  if (!report) return <Skeleton className="h-64" />;

  const measured = report.sessions.filter(
    (s) => s.attempt && s.limit?.maxAngleDeg,
  );
  const trendNote = movementTrendNote(report.sessions);

  return (
    <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
      <div className="space-y-4">
        {/* Live status: one big tappable card. */}
        <button
          type="button"
          onClick={() => go("live")}
          className="block w-full cursor-pointer text-left"
        >
          <Card
            tone={
              top?.tone === "danger"
                ? "danger"
                : running
                  ? "success"
                  : undefined
            }
            className="flex items-center gap-4"
          >
            <span
              className={cn(
                "grid size-12 shrink-0 place-items-center rounded-full",
                running
                  ? "bg-success-soft text-success"
                  : "bg-surface-2 text-muted",
              )}
            >
              <Radio size={22} aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-lg font-semibold">
                {running
                  ? `${name} lagi latihan`
                  : rows.length
                    ? "HP-nya on, belum mulai"
                    : "Lagi nggak latihan"}
              </span>
              <span className="block text-base text-muted">
                {running
                  ? "Tap buat lihat gerakannya real-time"
                  : "Pas mulai latihan, kamu bisa nonton live di sini"}
              </span>
            </span>
            <ChevronRight className="text-muted" aria-hidden />
          </Card>
        </button>

        {/* Line trend like the therapist sees, from the same patient sessions. */}
        <Card collapsible title="Grafik gerak" icon={ChartColumn}>
          <TrendLine
            points={measured
              .slice()
              .sort((a, b) => +new Date(a.startedAt) - +new Date(b.startedAt))
              .map((x) => ({
                t: new Date(x.startedAt).toISOString(),
                maxDeg: x.attempt?.maxAngleDeg ?? 0,
              }))}
          />
          {trendNote && (
            <p className="mt-3 rounded-(--radius-control) border border-border/60 bg-surface-2/55 p-3 text-base leading-relaxed text-muted">
              Puncak gerakan lengan tercatat{" "}
              <strong className="font-semibold text-text tabular-nums">
                naik {trendNote.delta}°
              </strong>{" "}
              dibandingkan awal latihan, masih dalam{" "}
              <strong className="font-semibold text-text tabular-nums">
                batas terapis ({trendNote.limit}°)
              </strong>
              .
            </p>
          )}
        </Card>

        {/* The therapist's plan, each exercise separated in its own sub-card. */}
        <Card collapsible title="Latihan dari terapis" icon={Hand}>
          {report.exercises.length === 0 ? (
            <p className="text-base text-muted">Terapis belum bikin program.</p>
          ) : (
            <ul className="space-y-3">
              {report.exercises.map((e) => {
                const info = exerciseInfo(e.slug, e.name);
                return (
                  <li
                    key={e.planExerciseId}
                    className="grid grid-cols-[auto_1fr] items-center gap-3.5 rounded-(--radius-control) border border-border/75 bg-surface-2/40 p-3.5"
                  >
                    <div className="rounded-xl bg-surface/90 p-1.5">
                      <PosePic
                        slug={e.slug}
                        angle={e.limit?.maxAngleDeg ?? null}
                        limit={e.limit?.maxAngleDeg}
                        size={88}
                      />
                    </div>
                    <div className="min-w-0 space-y-1.5">
                      <div className="leading-snug">
                        <span className="text-base font-bold text-text">
                          {info.title}
                        </span>
                        {info.sub && (
                          <span className="block text-sm font-medium text-muted">
                            {info.sub}
                          </span>
                        )}
                      </div>
                      {info.how && (
                        <p className="text-sm leading-relaxed text-text">
                          {info.how}
                        </p>
                      )}
                      {info.phone && (
                        <p className="flex items-start gap-2 rounded-lg border border-border/60 bg-surface/85 px-2.5 py-1.5 text-sm leading-snug text-muted">
                          <Smartphone
                            size={15}
                            className="mt-0.5 shrink-0 text-primary"
                            aria-hidden
                          />
                          <span>{info.phone}</span>
                        </p>
                      )}
                      {e.limit && (
                        <p className="inline-flex flex-wrap items-center gap-1 rounded-full bg-danger-soft/65 px-2.5 py-1 text-sm text-danger tabular-nums">
                          <span>Batas maks</span>
                          <strong className="font-bold">
                            {Math.round(e.limit.maxAngleDeg)}°
                          </strong>
                          <span>· jangan lewat garis merah</span>
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      <div className="space-y-4">
        {report.alerts.length > 0 && (
          <Card
            collapsible
            title="Peringatan"
            icon={OctagonAlert}
            tone="danger"
          >
            <ul className="space-y-2.5">
              {report.alerts.slice(0, 4).map((a) => {
                const unit = a.breach?.kind === "VELOCITY" ? "°/s" : "°";
                const metric =
                  a.breach?.kind === "VELOCITY" ? "Kecepatan" : "Sudut";
                return (
                  <li
                    key={a.id}
                    className="rounded-(--radius-control) border border-danger/20 bg-danger-soft/35 p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="flex flex-wrap items-baseline gap-2">
                        <span className="text-base font-semibold text-text">
                          {exerciseInfo(a.exercise.slug, a.exercise.name).title}
                        </span>
                        <span className="text-sm text-muted">
                          {dayWord(a.createdAt, now)}
                        </span>
                      </span>
                      <Badge tone="danger">{a.level}</Badge>
                    </div>
                    {a.breach ? (
                      <p className="mt-1.5 text-base leading-snug text-text tabular-nums">
                        <span className="text-muted">{metric} </span>
                        <strong className="font-bold text-danger">
                          {Math.round(a.breach.value)}
                          {unit}
                        </strong>{" "}
                        <span className="text-sm text-muted">
                          (batas {Math.round(a.breach.limit)}
                          {unit})
                        </span>
                      </p>
                    ) : (
                      <p className="mt-1 text-sm text-muted">dicek terapis</p>
                    )}
                  </li>
                );
              })}
            </ul>
            <div className="mt-3.5 space-y-2.5 border-t border-border/70 pt-3">
              <p className="text-sm leading-relaxed text-muted">
                HP memberikan{" "}
                <strong className="font-semibold text-text">
                  peringatan suara
                </strong>{" "}
                dan dapat{" "}
                <strong className="font-semibold text-text">
                  menjeda latihan
                </strong>{" "}
                ketika gerakan melewati batas yang ditetapkan terapis.
              </p>
              <p className="rounded-(--radius-control) border border-danger/30 bg-danger-soft/45 px-3 py-2.5 text-sm leading-relaxed text-text">
                <strong className="font-semibold text-danger">
                  Gejala baru atau darurat:
                </strong>{" "}
                segera hubungi layanan darurat melalui{" "}
                <strong className="font-semibold">tombol SOS</strong>.
              </p>
            </div>
          </Card>
        )}

        <QuickReport sessions={report.sessions} name={name} now={now} />
      </div>
    </div>
  );
}

// --- LIVE ----------------------------------------------------------------------

export function LiveView({
  name: _name,
  room,
  exercises,
}: {
  name: string;
  room: Room;
  exercises?: CaregiverReport["exercises"];
}) {
  const now = useNow(250);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (!paused) return;
    const t = setTimeout(() => setPaused(false), 2500);
    return () => clearTimeout(t);
  }, [paused]);

  if (room.state !== "open")
    return (
      <Alert
        tone={room.state === "error" ? "danger" : "info"}
        title={
          room.state === "error"
            ? "Live nggak bisa dibuka"
            : "Nyambung ke live…"
        }
      >
        {room.state === "error" && "Cek internet kamu, terus buka lagi."}
      </Alert>
    );

  const rows = liveRows(room, now);
  const top = worst(rows.map((r) => r.cond.primary));
  const anyRunning = rows.some((r) => r.st?.phase === "running" && !r.stale);
  // Main phone: the one exercising, else the first one.
  const main = rows.find((r) => r.st?.phase === "running") ?? rows[0];

  const segments: BuddySegment[] = rows.flatMap(({ pl, st, stale, cond }) =>
    pl
      ? [
          {
            segment: pl.segment,
            side: pl.side,
            angleDeg: st && !stale ? drawAngle(st).deg : null,
            tone: cond.primary.tone,
          },
        ]
      : [],
  );
  const ghosts: BuddyGhost[] = [];
  const liveSegs = new Set<string>();
  const seenGhosts = new Set<string>();
  const pushGhost = (
    segment: "upper-arm" | "forearm",
    side: BuddyGhost["side"],
    limitDeg: number,
  ) => {
    const key = `${segment}:${side}`;
    if (seenGhosts.has(key)) return;
    seenGhosts.add(key);
    ghosts.push({ segment, side, limitDeg });
  };
  for (const { pl, st } of rows) {
    if (pl && st && (pl.segment === "upper-arm" || pl.segment === "forearm")) {
      liveSegs.add(pl.segment);
      pushGhost(pl.segment, pl.side, st.config.envelope.maxAngleDeg);
    }
  }
  for (const ex of exercises ?? []) {
    if (!ex.limit?.maxAngleDeg) continue;
    const pl = exercisePlacement(ex.slug);
    if (
      pl &&
      (pl.segment === "upper-arm" || pl.segment === "forearm") &&
      !liveSegs.has(pl.segment)
    ) {
      pushGhost(pl.segment, pl.side, ex.limit.maxAngleDeg);
    }
  }

  const lastBreach = rows
    .flatMap((r) => r.ph?.breaches ?? [])
    .sort((a, b) => b.at - a.at)[0];

  const st = main?.st && !main.stale ? main.st : null;
  const env = st?.config.envelope;
  const lost = rows.some(
    (r) =>
      r.cond.primary.code === "lost-while-running" ||
      r.cond.primary.code === "sensor-lost",
  );

  return (
    <div className="space-y-4">
      <AnimatePresence initial={false}>
        {lastBreach && now - lastBreach.at < 6000 && (
          <motion.div
            key={lastBreach.at}
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            <Alert tone="danger" big title="Lewat batas dari terapis">
              {lastBreach.kind === "angle"
                ? "Lengannya kenaikan."
                : "Gerakannya kecepetan."}{" "}
              Suruh berhenti dulu, istirahat, cek dia oke.
            </Alert>
          </motion.div>
        )}
      </AnimatePresence>

      {lost && (
        <Alert tone="danger" title="Nggak kepantau" icon={Unplug}>
          Sensor HP-nya berhenti (layar kekunci atau app ketutup), jadi latihan
          otomatis di-pause. Nggak kepantau = nggak aman. Cek langsung ya.
        </Alert>
      )}

      <Card className="flex flex-col items-center">
        <BodyBuddy
          segments={segments}
          worst={top}
          ghosts={ghosts}
          size={230}
          bubble={caregiverBubble(top)}
          caption={null}
          annotate
        />
        <div className="mt-2">
          <Legend />
        </div>
        {rows.length === 0 && (
          <p className="mt-3 text-center text-base text-muted">
            Belum ada gerakan yang ditampilkan. Saat pasien memulai latihan,
            ilustrasi stickman akan mengikuti gerakan lengan pasien secara
            langsung.
          </p>
        )}
      </Card>

      {st && env && (
        <Card title="Lagi ngapain sekarang" icon={Activity}>
          <p className="mb-3 text-lg font-medium">
            {angleSentence(st.angleDeg, env.maxAngleDeg)}
          </p>
          <ZoneBar
            label="Tinggi lengan"
            value={st.angleDeg}
            limit={env.maxAngleDeg}
          />
          <div className="mt-4">
            <p className="mb-2 text-base">
              {speedSentence(Math.abs(st.velDegS), env.maxVelDegPerS)}
            </p>
            <ZoneBar
              label="Speed"
              value={Math.abs(st.velDegS)}
              limit={env.maxVelDegPerS}
              unit="°/s"
            />
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <div className="rounded-(--radius-control) bg-surface-2 p-3">
              <div className="flex items-center gap-1 text-base text-muted">
                <Repeat size={14} aria-hidden /> Reps
              </div>
              <motion.div
                key={st.reps}
                initial={{ scale: 1.2 }}
                animate={{ scale: 1 }}
                className="text-3xl font-bold tabular-nums"
              >
                {st.reps}
              </motion.div>
              <div className="text-sm text-muted">
                1 rep = naik terus turun lagi
              </div>
            </div>
            <div className="rounded-(--radius-control) bg-surface-2 p-3">
              <div className="flex items-center gap-1 text-base text-muted">
                <Gauge size={14} aria-hidden /> Paling tinggi
              </div>
              <div
                className={cn(
                  "text-3xl font-bold tabular-nums",
                  zoneOf(st.maxAngleDeg, env.maxAngleDeg) === "over" &&
                    "text-danger",
                )}
              >
                {Math.round(st.maxAngleDeg)}°
              </div>
              <div className="text-sm text-muted">di sesi ini</div>
            </div>
          </div>
        </Card>
      )}

      {anyRunning && (
        <Card>
          <Button
            variant="danger"
            size="xl"
            stable
            icon={PauseCircle}
            onClick={() => {
              room.send("pause", {});
              setPaused(true);
            }}
          >
            {paused ? "Pause terkirim" : "Pause latihan"}
          </Button>
          <p className="mt-2 text-base text-muted">
            Cuma bisa nge-pause. Kamu nggak bisa mulai atau ngubah latihan dari
            sini, itu urusan terapis.
          </p>
        </Card>
      )}
    </div>
  );
}

// --- REPORT --------------------------------------------------------------------

function WeekStrip({ sessions, now }: { sessions: Sess[]; now: number }) {
  const days = dayBuckets(
    sessions.map((s) => ({
      status: s.status,
      startedAt: s.startedAt,
      breaches: s.breaches,
      peakRatio:
        s.attempt && s.limit.maxAngleDeg
          ? s.attempt.maxAngleDeg / s.limit.maxAngleDeg
          : null,
    })),
    now,
  );
  return (
    <div className="grid grid-cols-7 gap-1">
      {days.map((d) => {
        const items: SessionStatus[] = [
          ...Array(d.done).fill("COMPLETED"),
          ...Array(d.postponed).fill("POSTPONED"),
          ...Array(d.cannot).fill("CANNOT_DO"),
        ];
        const label = new Date(d.day).toLocaleDateString("id-ID", {
          weekday: "narrow",
        });
        return (
          <div
            key={d.day}
            className={cn(
              "flex min-h-28 flex-col items-center gap-1 rounded-xl bg-surface-2 p-1.5",
              d.breaches > 0 && "ring-2 ring-danger/60",
            )}
          >
            <span className="text-sm font-semibold text-muted">{label}</span>
            {items.slice(0, 4).map((s, i) => {
              const I = STATUS_ICON[s];
              return (
                <span
                  // biome-ignore lint/suspicious/noArrayIndexKey: icons of one day have no identity
                  key={i}
                  className={cn(
                    "grid size-6 place-items-center rounded-full",
                    s === "COMPLETED" && "bg-success text-success-fg",
                    s === "POSTPONED" && "bg-warning-soft text-warning",
                    s === "CANNOT_DO" && "bg-surface text-muted",
                  )}
                >
                  <I size={13} aria-hidden />
                </span>
              );
            })}
            {items.length > 4 && (
              <span className="text-[10px] text-muted">
                +{items.length - 4}
              </span>
            )}
            {d.breaches > 0 && (
              <span className="mt-auto flex items-center text-[10px] font-semibold text-danger">
                <BellRing size={10} aria-hidden />
                {d.breaches}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

function SessionRow({ s, now }: { s: Sess; now: number }) {
  const [open, setOpen] = useState(false);
  const info = exerciseInfo(s.exercise.slug, s.exercise.name);
  const I = STATUS_ICON[s.status];
  const z = zoneOf(s.attempt?.maxAngleDeg, s.limit.maxAngleDeg);
  return (
    <li className="rounded-(--radius-control) bg-surface-2">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex min-h-14 w-full cursor-pointer items-center gap-3 p-3 text-left"
      >
        <Badge tone={STATUS_TONE[s.status]}>
          <I size={14} aria-hidden /> {STATUS_WORD[s.status]}
        </Badge>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{info.title}</span>
          <span className="block text-base text-muted">
            {dayWord(s.startedAt, now)} {time(s.startedAt)} · lapor:{" "}
            {s.reportedBy === "CAREGIVER" ? "pendamping" : "pasien"}
          </span>
        </span>
        {s.attempt && <Badge tone={ZONE_TONE[z]}>{ZONE_LABEL[z]}</Badge>}
        <ChevronRight
          size={18}
          className={cn("text-muted transition-transform", open && "rotate-90")}
          aria-hidden
        />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="space-y-3 px-3 pb-3">
              {s.attempt ? (
                <>
                  <SessionReplay
                    slug={s.exercise.slug}
                    peak={s.attempt.maxAngleDeg}
                    limit={s.limit.maxAngleDeg}
                    size={110}
                    title="Replay sesi ini"
                  />
                  <p className="text-base">
                    {angleSentence(s.attempt.maxAngleDeg, s.limit.maxAngleDeg)}
                  </p>
                  <ZoneBar
                    label="Paling cepat"
                    value={s.attempt.maxVelDegPerS}
                    limit={s.limit.maxVelDegPerS}
                    unit="°/s"
                  />
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-lg bg-surface p-2">
                      <div className="text-xl font-bold tabular-nums">
                        {s.attempt.reps}
                      </div>
                      <div className="text-xs text-muted">reps</div>
                    </div>
                    <div className="rounded-lg bg-surface p-2">
                      <div className="text-xl font-bold tabular-nums">
                        {minutes(s.attempt.activeMs)}
                      </div>
                      <div className="text-xs text-muted">gerak</div>
                    </div>
                    <div className="rounded-lg bg-surface p-2">
                      <div
                        className={cn(
                          "text-xl font-bold tabular-nums",
                          s.breaches > 0 && "text-danger",
                        )}
                      >
                        {s.breaches}
                      </div>
                      <div className="text-xs text-muted">alert</div>
                    </div>
                  </div>
                </>
              ) : (
                <p className="text-base text-muted">
                  {s.status === "CANNOT_DO"
                    ? "Ditandai nggak bisa. Itu bukan gagal, terapis jadi tahu buat nyesuaiin."
                    : "Ditunda. Santai, bisa dilanjut nanti."}
                </p>
              )}
              {s.feedback?.difficulty != null && (
                <p className="text-base">
                  Rasanya:{" "}
                  <b>
                    {[
                      "",
                      "gampang banget",
                      "gampang",
                      "lumayan",
                      "susah",
                      "susah banget",
                    ][s.feedback.difficulty] ?? s.feedback.difficulty}
                  </b>
                </p>
              )}
              {s.feedback?.note && (
                <p className="rounded-lg bg-surface p-2 text-base">
                  "{s.feedback.note}"
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}

/** One exercise: chart of every session; tap a bar and the stickman replays that session. */
function ExerciseReport({
  title,
  slug,
  sessions,
  best,
  now,
}: {
  title: string;
  slug: string;
  sessions: Sess[];
  best: Sess | undefined;
  now: number;
}) {
  const measured = sessions
    .filter((x) => x.attempt)
    .slice(0, 10)
    .reverse();
  const [sel, setSel] = useState<string | null>(
    measured[measured.length - 1]?.id ?? null,
  );
  const pick = measured.find((x) => x.id === sel) ?? measured.at(-1);
  const over = measured.filter(
    (x) => zoneOf(x.attempt?.maxAngleDeg, x.limit.maxAngleDeg) === "over",
  ).length;
  return (
    <Card title={title} icon={Activity}>
      <p className="mb-3 text-base text-muted">
        Setiap bar mewakili satu sesi latihan. Semakin tinggi bar, semakin
        tinggi posisi lengan yang tercatat selama latihan. Pilih bar untuk
        melihat kembali rekaman gerakannya.
      </p>
      <SessionChart
        sessions={measured.map((x) => ({
          id: x.id,
          startedAt: x.startedAt,
          peak: x.attempt?.maxAngleDeg ?? 0,
          limit: x.limit.maxAngleDeg,
          label: new Date(x.startedAt).toLocaleDateString("id-ID", {
            day: "numeric",
            month: "numeric",
          }),
        }))}
        selected={pick?.id ?? null}
        onSelect={setSel}
      />
      {measured.length > 0 && (
        <p className="mt-3 text-base">
          {over === 0
            ? `${measured.length} latihan terakhir semuanya di bawah garis merah. Mantap.`
            : `${over} dari ${measured.length} latihan sempat lewat garis merah. Cek bar merahnya.`}
        </p>
      )}
      {pick?.attempt && (
        <SessionReplay
          key={pick.id}
          className="mt-3"
          slug={slug}
          peak={pick.attempt.maxAngleDeg}
          limit={pick.limit.maxAngleDeg}
          title={`Replay: ${dayWord(pick.startedAt, now)} ${time(pick.startedAt)}`}
        />
      )}
      {best?.attempt && (
        <p className="mt-2 text-base text-muted">
          Paling tinggi 2 minggu ini: {Math.round(best.attempt.maxAngleDeg)}°
          (batas terapis {Math.round(best.limit.maxAngleDeg)}°).
        </p>
      )}
    </Card>
  );
}

export function ReportView({ report }: { report: CaregiverReport | null }) {
  const now = useNow(60_000);
  const [show, setShow] = useState(8);
  if (!report) return <Skeleton className="h-64" />;
  const byEx = report.exercises.map((e) => ({
    e,
    s: report.sessions.filter(
      (s) =>
        s.planExerciseId === e.planExerciseId || s.exercise.slug === e.slug,
    ),
  }));
  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <QuickReport
          sessions={report.sessions}
          name={report.patient.displayName}
          now={now}
        />
        <Card title="7 hari terakhir" icon={CalendarDays}>
          <WeekStrip sessions={report.sessions} now={now} />
          <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-base text-muted">
            <span className="inline-flex items-center gap-1">
              <Check size={12} aria-hidden /> Selesai
            </span>
            <span aria-hidden>·</span>
            <span className="inline-flex items-center gap-1">
              <Clock size={12} aria-hidden /> Ditunda
            </span>
            <span aria-hidden>·</span>
            <span className="inline-flex items-center gap-1">
              <X size={12} aria-hidden /> Tidak selesai
            </span>
            <span aria-hidden>·</span>
            <span className="inline-flex items-center gap-1 text-danger">
              <BellRing size={12} aria-hidden /> Ada peringatan
            </span>
          </div>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        {byEx.map(({ e, s }) => {
          const info = exerciseInfo(e.slug, e.name);
          const best = s
            .filter((x) => x.attempt)
            .sort(
              (a, b) =>
                (b.attempt?.maxAngleDeg ?? 0) - (a.attempt?.maxAngleDeg ?? 0),
            )[0];
          return (
            <ExerciseReport
              key={e.planExerciseId}
              title={info.title}
              slug={e.slug}
              sessions={s}
              best={best}
              now={now}
            />
          );
        })}
      </div>

      <Card title="Alerts" icon={OctagonAlert}>
        {report.alerts.length === 0 ? (
          <p className="text-base text-muted">
            Nggak ada alert 2 minggu ini. Nice.
          </p>
        ) : (
          <ul className="space-y-2">
            {report.alerts.map((a) => (
              <li
                key={a.id}
                className="rounded-(--radius-control) bg-danger-soft/50 p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">
                    {exerciseInfo(a.exercise.slug, a.exercise.name).title}
                  </span>
                  <span className="text-base text-muted">
                    {dayWord(a.createdAt, now)} {time(a.createdAt)}
                  </span>
                </div>
                {a.breach && (
                  <p className="mt-1 text-base leading-snug tabular-nums">
                    {a.breach.kind === "ANGLE"
                      ? "Lengan naik "
                      : "Gerakan secepat "}
                    <strong className="font-bold text-danger">
                      {Math.round(a.breach.value)}
                      {a.breach.kind === "ANGLE" ? "°" : "°/s"}
                    </strong>
                    <span className="text-sm text-muted">
                      , lewat batas terapis {Math.round(a.breach.limit)}
                      {a.breach.kind === "ANGLE" ? "°" : "°/s"}
                    </span>
                  </p>
                )}
                <p className="mt-1 text-base text-muted">
                  {a.status === "ACKNOWLEDGED"
                    ? "Terapis udah lihat."
                    : a.status === "FALSE_ALARM"
                      ? "Terapis nandain ini salah alarm."
                      : "Belum dicek terapis."}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Semua sesi" icon={Repeat}>
        {report.sessions.length === 0 ? (
          <p className="text-base text-muted">Belum ada sesi.</p>
        ) : (
          <>
            <ul className="space-y-2">
              {report.sessions.slice(0, show).map((s) => (
                <SessionRow key={s.id} s={s} now={now} />
              ))}
            </ul>
            {show < report.sessions.length && (
              <Button
                variant="ghost"
                stable
                className="mt-2 min-h-12 w-full"
                onClick={() => setShow(show + 10)}
              >
                Lihat lagi
              </Button>
            )}
          </>
        )}
      </Card>
    </div>
  );
}

// --- GUIDE ---------------------------------------------------------------------

/** Arm going up and down so "1 rep" is obvious. Static in lite / reduced-motion mode. */
function RepDemo() {
  const reduce = useReducedMotionConfig();
  const [up, setUp] = useState(false);
  useEffect(() => {
    if (reduce) return;
    // 3 reps then stop: nothing animates forever (lowest-end phones).
    let n = 0;
    const id = setInterval(() => {
      setUp((u) => !u);
      if (++n >= 6) clearInterval(id);
    }, 1400);
    return () => clearInterval(id);
  }, [reduce]);
  return (
    <PosePic
      slug="shoulder-flexion"
      angle={reduce ? 70 : up ? 70 : 5}
      limit={90}
      size={110}
    />
  );
}

function GuideItem({
  pic,
  title,
  children,
}: {
  pic: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <div className="grid grid-cols-[auto_1fr] items-center gap-3">
        <div className="w-[110px]">{pic}</div>
        <div className="min-w-0">
          <h3 className="mb-1 text-lg font-semibold">{title}</h3>
          <div className="space-y-1 text-base">{children}</div>
        </div>
      </div>
    </Card>
  );
}

export function GuideView() {
  return (
    <div className="space-y-4">
      <p className="px-1 text-base text-muted">
        Panduan membaca informasi di aplikasi
      </p>
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <Card title="Garis merah menunjukkan batas gerakan" icon={Hand}>
          <p className="text-base">
            Terapis menentukan batas maksimal gerakan lengan pasien. Garis
            putus-putus merah menunjukkan batas tersebut, sedangkan area hijau
            menunjukkan zona gerakan yang masih diperbolehkan.
          </p>
          <SessionReplay
            className="mt-3"
            slug="shoulder-flexion"
            peak={78}
            limit={90}
            title="Contoh: latihan yang aman"
          />
          <p className="mt-2 text-base text-muted">
            Perhatikan gerakan lengan yang naik dan turun tanpa melewati garis
            merah. Angka sudut dan bar akan tetap berwarna hijau selama gerakan
            berada dalam batas.
          </p>
        </Card>
        <Card title="Gerakan melewati batas" icon={OctagonAlert}>
          <p className="text-base">
            Ketika lengan melewati garis merah, HP akan memberikan peringatan
            suara. Latihan juga dapat dijeda otomatis jika fitur tersebut
            diaktifkan oleh terapis.
          </p>
          <SessionReplay
            className="mt-3"
            slug="shoulder-flexion"
            peak={104}
            limit={90}
            title="Contoh: lewat batas"
          />
          <p className="mt-2 text-base text-muted">
            Jika peringatan muncul, bantu pasien menghentikan gerakan dan
            beristirahat sejenak. Tanyakan apakah pasien merasa nyaman atau
            mengalami keluhan.
          </p>
        </Card>
        <Card title="Tekuk siku di meja" icon={Hand}>
          <p className="text-base">
            Pada latihan kedua, siku tetap bertumpu di meja sementara lengan
            bawah diangkat dan diturunkan. Garis merah tetap menunjukkan batas
            gerakan yang ditetapkan terapis.
          </p>
          <SessionReplay
            className="mt-3"
            slug="elbow-flexion"
            peak={95}
            limit={110}
            title="Contoh: tekuk siku"
          />
        </Card>
        <GuideItem pic={<RepDemo />} title="Repetisi (Reps)">
          <p>
            1 repetisi dihitung setiap kali lengan diangkat lalu diturunkan
            kembali. HP menghitungnya secara otomatis selama latihan.
          </p>
        </GuideItem>
        <GuideItem
          pic={
            <div className="grid size-[100px] place-items-center rounded-2xl bg-surface-2">
              <Gauge size={42} className="text-warning" aria-hidden />
            </div>
          }
          title="Kecepatan Gerakan (Speed)"
        >
          <p>
            Menunjukkan seberapa cepat lengan bergerak. Kecepatan gerakan
            dipantau berdasarkan batas yang ditetapkan terapis.
          </p>
          <ZoneBar className="mt-2" value={40} limit={120} unit="°/s" />
          <p className="pt-1 text-base font-medium text-muted">
            Batas kecepatan: 120°/detik
          </p>
        </GuideItem>
        <GuideItem
          pic={
            <div className="grid size-[100px] place-items-center rounded-2xl bg-danger-soft">
              <Unplug size={42} className="text-danger" aria-hidden />
            </div>
          }
          title="Pemantauan Terhenti"
        >
          <p>
            Jika layar HP terkunci atau aplikasi tertutup, sensor tidak dapat
            memantau gerakan. Latihan akan dijeda otomatis sampai pemantauan
            kembali tersedia.
          </p>
          <p className="pt-1 font-semibold">Apa yang perlu dilakukan?</p>
          <p className="text-muted">
            Buka kembali aplikasi Rehat di HP pasien dan pastikan sensor dapat
            memantau gerakan sebelum melanjutkan latihan.
          </p>
        </GuideItem>
        <GuideItem
          pic={
            <div className="grid size-[100px] place-items-center gap-1 rounded-2xl bg-surface-2">
              <span className="flex gap-1">
                <span className="grid size-7 place-items-center rounded-full bg-success text-success-fg">
                  <Check size={15} aria-hidden />
                </span>
                <span className="grid size-7 place-items-center rounded-full bg-warning-soft text-warning">
                  <Clock size={15} aria-hidden />
                </span>
                <span className="grid size-7 place-items-center rounded-full bg-surface text-muted">
                  <X size={15} aria-hidden />
                </span>
              </span>
            </div>
          }
          title="Status Latihan"
        >
          <p className="font-semibold">
            Selesai, Ditunda, atau Tidak Dapat Diselesaikan
          </p>
          <p>
            Status ini merupakan catatan aktivitas latihan, bukan penilaian
            keberhasilan pasien. Jika latihan tidak dapat diselesaikan,
            informasi tersebut tetap membantu terapis mengevaluasi dan
            menyesuaikan program latihan.
          </p>
        </GuideItem>
        <GuideItem
          pic={
            <div className="grid size-[100px] place-items-center rounded-2xl bg-danger">
              <Siren size={42} className="text-danger-fg" aria-hidden />
            </div>
          }
          title="Kapan Menggunakan SOS?"
        >
          <p>
            Segera cari bantuan medis jika pasien mengalami gejala baru seperti
            wajah mencong, lengan tiba-tiba melemah, bicara pelo, atau terjatuh.
            Jangan menunggu gejala membaik. Gunakan tombol <b>SOS</b> untuk
            menghubungi layanan darurat.
          </p>
          <p className="pt-1 text-base">
            <b>119</b> · Layanan darurat medis
            <br />
            <b>112</b> · Layanan darurat umum (sesuai ketersediaan wilayah)
          </p>
          <p className="pt-1 text-base text-muted">
            <b>Penting:</b> Rehat bukan alat diagnosis medis dan tidak dapat
            menilai kondisi pasien. Jika muncul gejala yang mengkhawatirkan,
            segera cari bantuan medis.
          </p>
        </GuideItem>
      </div>
    </div>
  );
}
