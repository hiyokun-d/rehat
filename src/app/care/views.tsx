"use client";
// The four caregiver sections. Design rule for every card: picture first, one plain sentence
// second, the number last (small). The reader has no medical background, so "82°" alone means
// nothing; "the arm is here, the red dashed line is the therapist's limit" does.
// The stickman is the same BodyBuddy the nurse sees, with the therapist's limit drawn on it.
import {
  Activity,
  BellRing,
  CalendarDays,
  Check,
  ChevronRight,
  Clock,
  Gauge,
  Hand,
  OctagonAlert,
  PauseCircle,
  Play,
  Radio,
  Repeat,
  Siren,
  Smartphone,
  Unplug,
  X,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotionConfig } from "motion/react";
import Link from "next/link";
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
import { Legend, PosePic, SessionChart, SessionReplay } from "./visuals";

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
 * Patient's phone died or they have none: the caregiver runs the exercise on THEIR phone (phone
 * sensor or IoT) for this patient. Opens the normal exercise app; it uses this patient's limits
 * from the therapist and logs the session to this patient, reported by the caregiver.
 */
export function StartHere({ href, name }: { href: string; name: string }) {
  return (
    <Card>
      <div className="flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
          <Smartphone size={20} aria-hidden />
        </span>
        <div className="min-w-0">
          <div className="text-lg font-semibold">Pakai HP kamu</div>
          <p className="text-sm text-muted">
            Pasang HP kamu di lengan {name}, terus Start. Batasnya tetap dari
            terapis, hasilnya masuk ke report {name}.
          </p>
        </div>
      </div>
      <Link
        href={href}
        className="mt-3 flex min-h-14 w-full items-center justify-center gap-2 rounded-(--radius-control) bg-primary px-4 text-lg font-semibold text-primary-fg hover:bg-primary-hover"
      >
        <Play size={20} aria-hidden /> Start latihan
      </Link>
    </Card>
  );
}

export function HomeView({
  name,
  report,
  room,
  go,
  startHref,
}: {
  name: string;
  report: CaregiverReport | null;
  room: Room;
  go: (t: Tab) => void;
  startHref: string;
}) {
  const now = useNow(1000);
  const rows = liveRows(room, now);
  const running = rows.find((r) => r.st?.phase === "running" && !r.stale);
  const top = worst(rows.map((r) => r.cond.primary));
  if (!report) return <Skeleton className="h-64" />;

  const today = report.sessions.filter(
    (s) => dayWord(s.startedAt, now) === "Hari ini",
  );
  const last = report.sessions.find((s) => s.attempt);
  const todayAlerts = report.alerts.filter(
    (a) => dayWord(a.createdAt, now) === "Hari ini",
  );

  return (
    <div className="space-y-4">
      {/* Live status: one big tappable card. */}
      {report && <QuickReport sessions={report.sessions} name={name} />}
      <button
        type="button"
        onClick={() => go("live")}
        className="block w-full text-left"
      >
        <Card
          tone={
            top?.tone === "danger" ? "danger" : running ? "success" : undefined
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
            <span className="block text-sm text-muted">
              {running
                ? "Tap buat lihat gerakannya real-time"
                : "Pas mulai latihan, kamu bisa nonton live di sini"}
            </span>
          </span>
          <ChevronRight className="text-muted" aria-hidden />
        </Card>
      </button>

      {!running && <StartHere href={startHref} name={name} />}

      {todayAlerts.length > 0 && (
        <Alert tone="danger" title={`${todayAlerts.length} alert hari ini`}>
          Gerakan sempat lewat batas dari terapis. Cek dia oke nggak, terus
          lihat detail di Report.
        </Alert>
      )}

      {/* Today in icons, not percentages. */}
      <Card title="Hari ini" icon={CalendarDays}>
        {today.length === 0 ? (
          <p className="text-base text-muted">
            Belum ada latihan yang kecatat hari ini.
          </p>
        ) : (
          <ul className="space-y-2">
            {today.map((s) => {
              const I = STATUS_ICON[s.status];
              const info = exerciseInfo(s.exercise.slug, s.exercise.name);
              return (
                <li key={s.id} className="flex items-center gap-3">
                  <span
                    className={cn(
                      "grid size-9 place-items-center rounded-full",
                      s.status === "COMPLETED" &&
                        "bg-success-soft text-success",
                      s.status === "CANNOT_DO" && "bg-surface-2 text-muted",
                      s.status === "POSTPONED" &&
                        "bg-warning-soft text-warning",
                    )}
                  >
                    <I size={18} aria-hidden />
                  </span>
                  <span className="flex-1">
                    <span className="block font-medium">{info.title}</span>
                    <span className="block text-sm text-muted">
                      {time(s.startedAt)} · {STATUS_WORD[s.status]}
                      {s.attempt ? ` · ${s.attempt.reps} reps` : ""}
                    </span>
                  </span>
                  {s.breaches > 0 && (
                    <Badge tone="danger">{s.breaches} alert</Badge>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {/* Last real session as a picture. */}
      {last?.attempt && (
        <Card title="Latihan terakhir" icon={Activity}>
          <div className="mb-3">
            <div className="font-semibold">
              {exerciseInfo(last.exercise.slug, last.exercise.name).title}
            </div>
            <div className="text-sm text-muted">
              {dayWord(last.startedAt, now)}, {time(last.startedAt)} ·{" "}
              {last.attempt.reps} reps
            </div>
          </div>
          <SessionReplay
            slug={last.exercise.slug}
            peak={last.attempt.maxAngleDeg}
            limit={last.limit.maxAngleDeg}
            size={120}
          />
          <p className="mt-3 text-base">
            {angleSentence(last.attempt.maxAngleDeg, last.limit.maxAngleDeg)}
          </p>
        </Card>
      )}

      {/* The therapist's plan, each exercise drawn with its limit. */}
      <Card title="Latihan dari terapis" icon={Hand}>
        {report.exercises.length === 0 ? (
          <p className="text-base text-muted">Terapis belum bikin program.</p>
        ) : (
          <ul className="space-y-4">
            {report.exercises.map((e) => {
              const info = exerciseInfo(e.slug, e.name);
              return (
                <li
                  key={e.planExerciseId}
                  className="grid grid-cols-[auto_1fr] items-center gap-3"
                >
                  <PosePic
                    slug={e.slug}
                    angle={e.limit?.maxAngleDeg ?? null}
                    limit={e.limit?.maxAngleDeg}
                    size={96}
                  />
                  <div>
                    <div className="font-semibold">
                      {info.title}
                      {info.sub && (
                        <span className="font-normal text-muted">
                          {" "}
                          ({info.sub})
                        </span>
                      )}
                    </div>
                    {info.how && <p className="text-sm">{info.how}</p>}
                    {info.phone && (
                      <p className="mt-1 flex items-center gap-1 text-sm text-muted">
                        <Smartphone size={14} aria-hidden /> {info.phone}
                      </p>
                    )}
                    {e.limit && (
                      <p className="mt-1 text-sm">
                        Max <b>{Math.round(e.limit.maxAngleDeg)}°</b>, tangan
                        nggak boleh lewat garis merah.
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
  );
}

// --- LIVE ----------------------------------------------------------------------

export function LiveView({
  name,
  room,
  startHref,
}: {
  name: string;
  room: Room;
  startHref: string;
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
  const ghosts: BuddyGhost[] = rows.flatMap(({ pl, st }) =>
    pl && st && (pl.segment === "upper-arm" || pl.segment === "forearm")
      ? [
          {
            segment: pl.segment,
            side: pl.side,
            limitDeg: st.config.envelope.maxAngleDeg,
          },
        ]
      : [],
  );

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
            HP {name} belum kebuka di halaman latihan. Pas dia mulai, stickman
            ini gerak ngikutin lengannya, real-time.
          </p>
        )}
      </Card>

      {!anyRunning && <StartHere href={startHref} name={name} />}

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
              <div className="flex items-center gap-1 text-sm text-muted">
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
              <div className="text-xs text-muted">
                1 rep = naik terus turun lagi
              </div>
            </div>
            <div className="rounded-(--radius-control) bg-surface-2 p-3">
              <div className="flex items-center gap-1 text-sm text-muted">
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
              <div className="text-xs text-muted">di sesi ini</div>
            </div>
          </div>
        </Card>
      )}

      {anyRunning && (
        <Card>
          <Button
            variant="danger"
            size="xl"
            icon={PauseCircle}
            onClick={() => {
              room.send("pause", {});
              setPaused(true);
            }}
          >
            {paused ? "Pause terkirim" : "Pause latihan"}
          </Button>
          <p className="mt-2 text-sm text-muted">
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
            <span className="text-xs font-semibold text-muted">{label}</span>
            {items.slice(0, 4).map((s, i) => {
              const I = STATUS_ICON[s];
              return (
                <span
                  // biome-ignore lint/suspicious/noArrayIndexKey: icons of one day have no identity
                  key={i}
                  className={cn(
                    "grid size-6 place-items-center rounded-full",
                    s === "COMPLETED" && "bg-success text-white",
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
        className="flex min-h-14 w-full items-center gap-3 p-3 text-left"
      >
        <Badge tone={STATUS_TONE[s.status]}>
          <I size={14} aria-hidden /> {STATUS_WORD[s.status]}
        </Badge>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{info.title}</span>
          <span className="block text-xs text-muted">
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
                <p className="text-sm">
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
                <p className="rounded-lg bg-surface p-2 text-sm">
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
      <p className="mb-3 text-sm text-muted">
        Satu bar = satu kali latihan. Makin tinggi bar-nya, makin tinggi
        lengannya diangkat. Tap bar buat replay gerakannya.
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
        <p className="mt-2 text-sm text-muted">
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
    s: report.sessions.filter((s) => s.planExerciseId === e.planExerciseId),
  }));
  return (
    <div className="space-y-4">
      <QuickReport
        sessions={report.sessions}
        name={report.patient.displayName}
        now={now}
      />
      <Card title="7 hari terakhir" icon={CalendarDays}>
        <WeekStrip sessions={report.sessions} now={now} />
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
          <span className="inline-flex items-center gap-1">
            <Check size={12} aria-hidden /> done
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock size={12} aria-hidden /> ditunda
          </span>
          <span className="inline-flex items-center gap-1">
            <X size={12} aria-hidden /> nggak bisa
          </span>
          <span className="inline-flex items-center gap-1 text-danger">
            <BellRing size={12} aria-hidden /> ada alert
          </span>
        </div>
        <p className="mt-2 text-xs text-muted">
          Ini catatan latihan aja, bukan nilai kesembuhan.
        </p>
      </Card>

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
                  <span className="text-xs text-muted">
                    {dayWord(a.createdAt, now)} {time(a.createdAt)}
                  </span>
                </div>
                {a.breach && (
                  <p className="text-sm">
                    {a.breach.kind === "ANGLE"
                      ? "Lengan naik"
                      : "Gerakan secepat"}{" "}
                    {Math.round(a.breach.value)}
                    {a.breach.kind === "ANGLE" ? "°" : "°/s"}, lewat batas
                    terapis {Math.round(a.breach.limit)}
                    {a.breach.kind === "ANGLE" ? "°" : "°/s"}.
                  </p>
                )}
                <p className="mt-1 text-xs text-muted">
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
                className="mt-2 w-full"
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
        <div>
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
        Nggak perlu ngerti medis. Ini cara baca semua yang ada di app.
      </p>
      <Card title="Garis merah = batas" icon={Hand}>
        <p className="text-base">
          Terapis yang nentuin seberapa tinggi lengan boleh naik. Itu garis
          putus-putus merah. Area hijau = zona aman.
        </p>
        <SessionReplay
          className="mt-3"
          slug="shoulder-flexion"
          peak={78}
          limit={90}
          title="Contoh: latihan yang aman"
        />
        <p className="mt-2 text-sm text-muted">
          Lihat: lengan naik turun, nggak nyentuh garis merah. Angka & bar ikut
          hijau.
        </p>
      </Card>
      <Card title="Lewat batas" icon={OctagonAlert}>
        <p className="text-base">
          Lengan ngelewatin garis merah. HP bunyi, dan bisa auto-pause kalau
          terapis set begitu.
        </p>
        <SessionReplay
          className="mt-3"
          slug="shoulder-flexion"
          peak={104}
          limit={90}
          title="Contoh: lewat batas"
        />
        <p className="mt-2 text-sm text-muted">
          Kamu: suruh berhenti, istirahat, tanya dia oke nggak.
        </p>
      </Card>
      <Card title="Tekuk siku di meja" icon={Hand}>
        <p className="text-base">
          Latihan kedua: siku diam di meja, lengan bawah yang naik. Garis merah
          sama aja artinya.
        </p>
        <SessionReplay
          className="mt-3"
          slug="elbow-flexion"
          peak={95}
          limit={110}
          title="Contoh: tekuk siku"
        />
      </Card>
      <GuideItem pic={<RepDemo />} title="Reps">
        <p>1 rep = lengan naik, terus turun lagi. Dihitung otomatis sama HP.</p>
      </GuideItem>
      <GuideItem
        pic={
          <div className="grid size-[100px] place-items-center rounded-2xl bg-surface-2">
            <Gauge size={42} className="text-warning" aria-hidden />
          </div>
        }
        title="Speed"
      >
        <p>
          Seberapa cepat lengannya gerak. Pelan = bagus. Kecepetan = bisa lewat
          batas speed dari terapis.
        </p>
        <ZoneBar value={40} limit={120} unit="°/s" />
      </GuideItem>
      <GuideItem
        pic={
          <div className="grid size-[100px] place-items-center rounded-2xl bg-danger-soft">
            <Unplug size={42} className="text-danger" aria-hidden />
          </div>
        }
        title="Nggak kepantau"
      >
        <p>
          Layar HP kekunci atau app ketutup, sensornya berhenti. Latihan
          langsung di-pause.
        </p>
        <p className="text-muted">
          Nggak kepantau = nggak aman. Buka lagi app-nya di HP pasien.
        </p>
      </GuideItem>
      <GuideItem
        pic={
          <div className="grid size-[100px] place-items-center gap-1 rounded-2xl bg-surface-2">
            <span className="flex gap-1">
              <span className="grid size-7 place-items-center rounded-full bg-success text-white">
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
        title="Done, ditunda, nggak bisa"
      >
        <p>
          Cuma catatan. "Nggak bisa" itu bukan gagal, justru bantu terapis
          nyesuaiin program.
        </p>
        <p className="text-muted">
          Bukan nilai kesembuhan. Progress pemulihan dinilai terapis.
        </p>
      </GuideItem>
      <GuideItem
        pic={
          <div className="grid size-[100px] place-items-center rounded-2xl bg-danger">
            <Siren size={42} className="text-danger-fg" aria-hidden />
          </div>
        }
        title="Kapan pencet SOS"
      >
        <p>
          Ada gejala baru: wajah mencong, lengan lemas tiba-tiba, ngomong pelo,
          jatuh. Jangan nunggu, langsung SOS (119 / 112).
        </p>
        <p className="text-muted">
          App ini nggak bisa nilai kondisi medis. Kalau ragu, telepon.
        </p>
      </GuideItem>
    </div>
  );
}
