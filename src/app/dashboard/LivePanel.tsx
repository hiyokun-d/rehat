"use client";
// Live view of ONE patient: every phone on their body, a character that mirrors them, every
// condition each phone can be in, and the last 60 s per phone. The screen never decides safety;
// the phones do (edge). The commands it sends can only make things safer or get attention:
// "pause" (one phone or all) and "ping" (chime + vibration + voice on the phone).
import {
  Activity,
  BellRing,
  Hand,
  Info,
  PauseCircle,
  PhoneCall,
  Search,
  Smartphone,
  Unplug,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { BodyBuddy, type BuddySegment } from "@/components/care/BodyBuddy";
import { AngleGauge } from "@/components/rehab/AngleGauge";
import { Alert } from "@/components/ui/Alert";
import { Badge, ExampleBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Disclosure } from "@/components/ui/Disclosure";
import type { LiveState } from "@/hooks/useLiveChannel";
import {
  CONDITIONS,
  type Cond,
  type CondCode,
  type CondTone,
  phoneCondition,
  STALE_MS,
  worst,
} from "@/lib/live/condition";
import {
  duplicateDisagreement,
  jointsFor,
  type SegmentReading,
} from "@/lib/live/fusion";
import { placementLabel, SEGMENTS, SIDE_LABEL } from "@/lib/live/placement";
import { drawAngle, exercisePlacement } from "@/lib/live/preview";
import type { LivePeer } from "@/lib/live/protocol";
import type { BreachEvent } from "@/lib/rehab/envelope";
import type { PhoneState } from "@/lib/rehab/messages";

export { STALE_MS };

export interface HistoryPoint {
  at: number;
  angle: number;
  vel: number;
  phase: string;
}

export interface PhoneLive {
  deviceId: string;
  state: PhoneState | null;
  receivedAt: number;
  breaches: (BreachEvent & { at: number })[];
  history: HistoryPoint[];
  firstSeen: number;
}

export type PingKind = "chime" | "call" | "find";

const BADGE: Record<
  CondTone,
  "danger" | "warning" | "success" | "primary" | "neutral"
> = {
  danger: "danger",
  warning: "warning",
  ok: "success",
  info: "primary",
  muted: "neutral",
};
const RING: Record<CondTone, string> = {
  danger: "ring-2 ring-danger",
  warning: "ring-2 ring-warning",
  ok: "ring-1 ring-success/50",
  info: "ring-1 ring-primary/40",
  muted: "",
};

function CondBadge({ c }: { c: Cond }) {
  return (
    <span title={c.hint}>
      <Badge tone={BADGE[c.tone]}>{c.label}</Badge>
    </span>
  );
}

const secs = (ms: number) =>
  ms < 1000
    ? "baru saja"
    : ms < 60_000
      ? `${Math.round(ms / 1000)} dtk lalu`
      : `${Math.round(ms / 60_000)} mnt lalu`;

/** Angle over the last 60 s with the therapist's limit as a dashed line. */
function Spark({
  h,
  limit,
  now,
}: {
  h: HistoryPoint[];
  limit: number;
  now: number;
}) {
  const W = 300;
  const H = 70;
  const top = Math.max(limit * 1.15, ...h.map((p) => p.angle), 10);
  const x = (at: number) => W - ((now - at) / 60_000) * W;
  const y = (a: number) => H - (Math.max(0, a) / top) * H;
  const d = h
    .map(
      (p, i) =>
        `${i ? "L" : "M"}${x(p.at).toFixed(1)},${y(p.angle).toFixed(1)}`,
    )
    .join(" ");
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="h-16 w-full"
      role="img"
      aria-label="Sudut 60 detik terakhir"
      preserveAspectRatio="none"
    >
      <line
        x1="0"
        x2={W}
        y1={y(limit)}
        y2={y(limit)}
        stroke="var(--color-danger)"
        strokeDasharray="4 4"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
      {h.length > 1 && (
        <path
          d={d}
          fill="none"
          stroke="var(--color-series-1)"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />
      )}
      {h
        .filter((p) => p.angle > limit)
        .map((p) => (
          <circle
            key={p.at}
            cx={x(p.at)}
            cy={y(p.angle)}
            r="2.5"
            fill="var(--color-danger)"
          />
        ))}
    </svg>
  );
}

function Cell({
  label,
  value,
  unit,
  tone,
}: {
  label: string;
  value: React.ReactNode;
  unit?: string;
  tone?: "danger" | "warning";
}) {
  return (
    <div className="rounded-(--radius-control) bg-surface-2 px-2.5 py-1.5">
      <div className="text-xs text-muted">{label}</div>
      <div
        className={`text-lg font-semibold tabular-nums ${tone === "danger" ? "text-danger" : tone === "warning" ? "text-warning" : ""}`}
      >
        {value}
        {unit && (
          <span className="ml-0.5 text-sm font-normal text-muted">{unit}</span>
        )}
      </div>
    </div>
  );
}

export function LivePanel({
  live,
  peers,
  phones,
  onPause,
  onPing,
  patientName,
}: {
  live: LiveState;
  peers: LivePeer[];
  phones: Record<string, PhoneLive>;
  onPause: (deviceId?: string) => void;
  onPing: (kind: PingKind, deviceId?: string) => void;
  patientName: string;
}) {
  const [now, setNow] = useState(() => Date.now());
  const [pinged, setPinged] = useState<string | null>(null);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (!pinged) return;
    const t = setTimeout(() => setPinged(null), 2500);
    return () => clearTimeout(t);
  }, [pinged]);
  const ping = (kind: PingKind, id?: string) => {
    onPing(kind, id);
    setPinged(`${kind}:${id ?? "all"}`);
  };

  const phonePeers = peers.filter((p) => p.role === "phone");
  const screens = peers.filter((p) => p.role === "screen").length;

  const rows = phonePeers.map((p) => {
    const ph = phones[p.deviceId];
    const st = ph?.state ?? null;
    const cond = phoneCondition(
      {
        state: st,
        receivedAt: ph?.receivedAt ?? 0,
        lastBreachAt: ph?.breaches[0]?.at ?? null,
        hasPlacement: !!p.placement,
      },
      now,
    );
    return { p, ph, st, cond, stale: !ph || now - ph.receivedAt > STALE_MS };
  });

  const readings: SegmentReading[] = rows.flatMap(({ p, ph, st }) =>
    p.placement && st && ph
      ? [
          {
            deviceId: p.deviceId,
            placement: p.placement,
            angleDeg: st.angleDeg,
            phase: st.phase,
            receivedAt: ph.receivedAt,
          },
        ]
      : [],
  );
  const joints = jointsFor(readings, now);
  const dupes = duplicateDisagreement(readings, now);
  const feed = Object.values(phones)
    .flatMap((p) => p.breaches.map((b) => ({ ...b, deviceId: p.deviceId })))
    .sort((a, b) => b.at - a.at);
  const anyRunning = rows.some((r) => r.st?.phase === "running");
  const top = worst(rows.map((r) => r.cond.primary));

  const buddy: BuddySegment[] = rows.flatMap(({ p, st, stale, cond }) => {
    // No body part picked on the phone: draw it where the exercise puts it.
    const pl = p.placement ?? exercisePlacement(st?.config.exercise);
    return pl
      ? [
          {
            segment: pl.segment,
            side: pl.side,
            // Measured angle while exercising; rough gravity preview before that (drawing only).
            angleDeg: st && !stale ? drawAngle(st).deg : null,
            tone: cond.primary.tone,
          },
        ]
      : [];
  });

  const totals = {
    reps: rows.reduce((a, r) => a + (r.st?.reps ?? 0), 0),
    breaches: feed.length,
    running: rows.filter((r) => r.st?.phase === "running" && !r.stale).length,
    lowBattery: rows.filter((r) =>
      r.cond.extras.some((e) => e.code === "battery-low"),
    ).length,
    peak: Math.max(0, ...rows.map((r) => r.st?.maxAngleDeg ?? 0)),
  };

  if (live !== "open")
    return (
      <Alert
        tone={live === "error" ? "danger" : "info"}
        title={
          live === "error"
            ? "Live pasien nggak bisa dibuka"
            : "Nyambung ke live pasien…"
        }
      >
        {live === "error" &&
          "Cek internet kamu. Live cuma bisa dibuka terapis pasien ini."}
      </Alert>
    );

  return (
    <div className="space-y-4">
      <AnimatePresence initial={false}>
        {feed.length > 0 && now - feed[0].at < 6000 && (
          <motion.div
            key={`b-${feed[0].at}`}
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            <Alert tone="danger" big title="Lewat batas dari terapis">
              {feed[0].kind === "angle" ? "Sudut" : "Kecepatan"}{" "}
              {feed[0].value.toFixed(0)}
              {feed[0].kind === "angle" ? "°" : "°/s"} (batas {feed[0].limit})
            </Alert>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Patient-level: character + totals + room-wide actions */}
      <div className="grid gap-4 lg:grid-cols-[auto_1fr]">
        <Card className="flex items-center justify-center">
          <BodyBuddy segments={buddy} worst={top} size={200} />
        </Card>
        <Card title={`${patientName} sekarang`} icon={Activity}>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            {top ? <CondBadge c={top} /> : <Badge>Belum ada HP</Badge>}
            <span className="text-sm text-muted">
              {phonePeers.length} HP di tubuh · {screens} layar memantau
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
            <Cell
              label="HP sedang latihan"
              value={`${totals.running}/${phonePeers.length}`}
            />
            <Cell label="Repetisi (semua HP)" value={totals.reps} />
            <Cell
              label="Sudut tertinggi"
              value={totals.peak.toFixed(0)}
              unit="°"
            />
            <Cell
              label="Lewat batas (live ini)"
              value={totals.breaches}
              tone={totals.breaches ? "danger" : undefined}
            />
            <Cell
              label="Baterai lemah"
              value={totals.lowBattery}
              tone={totals.lowBattery ? "warning" : undefined}
            />
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {anyRunning && (
              <Button
                variant="danger"
                icon={PauseCircle}
                onClick={() => onPause()}
              >
                Jeda semua
              </Button>
            )}
            <Button
              variant="secondary"
              icon={BellRing}
              disabled={!phonePeers.length}
              onClick={() => ping("chime")}
            >
              {pinged === "chime:all" ? "Terkirim" : "Bunyikan semua HP"}
            </Button>
            <Button
              variant="secondary"
              icon={PhoneCall}
              disabled={!phonePeers.length}
              onClick={() => ping("call")}
            >
              {pinged === "call:all" ? "Terkirim" : "Panggil pasien"}
            </Button>
          </div>
          <div className="mt-2 space-y-1 text-xs text-muted">
            <p
              className={
                !phonePeers.length ? "text-sm font-semibold text-warning" : ""
              }
            >
              Gunakan fitur ini untuk menarik perhatian pasien melalui HP yang
              sedang terhubung.
            </p>
            <p>Bunyikan: Mengirimkan nada dan getaran ke HP pasien.</p>
            <p>
              Panggil: Memutar nada disertai instruksi suara &quot;Terapis
              memanggil&quot;.
            </p>
            <p>
              Kedua fitur hanya berfungsi sebagai pemberitahuan dan tidak akan
              memulai, menghentikan, atau mengubah sesi latihan.
            </p>
            <p>
              Catatan: HP pasien perlu berinteraksi dengan halaman latihan
              terlebih dahulu agar browser mengizinkan pemutaran suara.
            </p>
          </div>
        </Card>
      </div>

      {phonePeers.length === 0 && (
        <Card title="Belum ada HP pasien yang nyambung" icon={Smartphone}>
          <p className="text-base text-muted">
            Buka tab "Sambung HP", scan QR atau ketik kode di HP pasien, lalu
            pilih HP dipasang di mana. Satu pasien boleh pakai beberapa HP.
          </p>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {rows.map(({ p, ph, st, cond, stale }) => {
          const env = st?.config.envelope;
          const limit = env?.maxAngleDeg ?? 90;
          const pct =
            st && env
              ? Math.round((st.angleDeg / env.maxAngleDeg) * 100)
              : null;
          const velPct =
            st && env
              ? Math.round((st.velDegS / env.maxVelDegPerS) * 100)
              : null;
          const seg = p.placement ? SEGMENTS[p.placement.segment] : null;
          const bat = st?.extras.battery;
          const myBreaches = ph?.breaches.length ?? 0;
          return (
            <motion.div key={p.deviceId} layout>
              <Card
                className={`h-full ${RING[cond.primary.tone]}`}
                title={p.placement ? placementLabel(p.placement) : p.label}
                icon={Smartphone}
                actions={
                  seg?.experimental ? (
                    <Badge tone="warning">eksperimen</Badge>
                  ) : null
                }
              >
                <div className="mb-2 flex flex-wrap gap-1.5">
                  <CondBadge c={cond.primary} />
                  {cond.extras.map((e) => (
                    <CondBadge key={e.code} c={e} />
                  ))}
                </div>
                <p className="mb-2 text-sm text-muted">{cond.primary.hint}</p>
                {cond.primary.code === "lost-while-running" && (
                  <Alert tone="danger" title="Nggak terpantau" icon={Unplug}>
                    Nggak terpantau = nggak aman. HP otomatis jeda latihan kalau
                    sensornya hilang. Cek pasien langsung ya.
                  </Alert>
                )}
                {st?.phase === "calibrating" && (
                  <div className="mb-2 h-2 overflow-hidden rounded-full bg-surface-2">
                    <motion.div
                      className="h-full bg-primary"
                      animate={{
                        width: `${Math.round(st.calibrationProgress * 100)}%`,
                      }}
                    />
                  </div>
                )}
                <div className="grid grid-cols-[1fr_auto] items-end gap-3">
                  <AngleGauge
                    angleDeg={st && !stale ? st.angleDeg : null}
                    limitDeg={limit}
                    over={!!st && st.angleDeg > limit}
                  />
                  <div className="pb-2 text-right">
                    <div className="text-xs text-muted">dari batas</div>
                    <div
                      className={`text-2xl font-bold tabular-nums ${pct !== null && pct > 100 ? "text-danger" : pct !== null && pct >= 85 ? "text-warning" : ""}`}
                    >
                      {pct ?? "–"}%
                    </div>
                  </div>
                </div>

                <div className="mt-2 grid grid-cols-3 gap-1.5">
                  <Cell label="Repetisi" value={st?.reps ?? "–"} />
                  <Cell
                    label="Kecepatan"
                    value={st ? st.velDegS.toFixed(0) : "–"}
                    unit="°/s"
                    tone={
                      velPct !== null && velPct > 100 ? "danger" : undefined
                    }
                  />
                  <Cell
                    label="Tertinggi"
                    value={st ? st.maxAngleDeg.toFixed(0) : "–"}
                    unit="°"
                  />
                  <Cell
                    label="Kemiringan"
                    value={st ? st.tiltDeg.toFixed(0) : "–"}
                    unit="°"
                  />
                  <Cell
                    label="Batas sudut"
                    value={env ? env.maxAngleDeg : "–"}
                    unit="°"
                  />
                  <Cell
                    label="Batas cepat"
                    value={env ? env.maxVelDegPerS : "–"}
                    unit="°/s"
                  />
                  <Cell
                    label="Lewat batas"
                    value={myBreaches}
                    tone={myBreaches ? "danger" : undefined}
                  />
                  <Cell
                    label="Baterai"
                    value={
                      bat
                        ? `${Math.round(bat.level * 100)}%${bat.charging ? "+" : ""}`
                        : "–"
                    }
                    tone={
                      bat && bat.level < 0.15 && !bat.charging
                        ? "warning"
                        : undefined
                    }
                  />
                  <Cell
                    label="Data"
                    value={st ? st.rate.hz.toFixed(0) : "–"}
                    unit="Hz"
                    tone={
                      cond.extras.some((e) => e.code === "slow-rate")
                        ? "warning"
                        : undefined
                    }
                  />
                </div>

                <div className="mt-3">
                  <div className="flex justify-between text-xs text-muted">
                    <span>Sudut 60 detik terakhir</span>
                    <span className="text-danger">– – batas terapis</span>
                  </div>
                  <Spark h={ph?.history ?? []} limit={limit} now={now} />
                </div>

                <Disclosure title="Detail teknis" icon={Info}>
                  <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm tabular-nums">
                    <dt className="text-muted">Perangkat</dt>
                    <dd className="truncate">{p.label}</dd>
                    <dt className="text-muted">Sumber</dt>
                    <dd>{st?.source ?? "–"}</dd>
                    <dt className="text-muted">Data terakhir</dt>
                    <dd>{ph?.receivedAt ? secs(now - ph.receivedAt) : "–"}</dd>
                    <dt className="text-muted">Tersambung</dt>
                    <dd>{ph ? secs(now - ph.firstSeen) : "–"}</dd>
                    <dt className="text-muted">Jeda sampel (median/maks)</dt>
                    <dd>
                      {st
                        ? `${st.rate.dtMedianMs.toFixed(0)} / ${st.rate.dtMaxMs.toFixed(0)} ms`
                        : "–"}
                    </dd>
                    <dt className="text-muted">Interval dilaporkan</dt>
                    <dd>
                      {st?.reportedIntervalMs != null
                        ? `${st.reportedIntervalMs.toFixed(0)} ms`
                        : "–"}
                    </dd>
                    <dt className="text-muted">Arah gerak</dt>
                    <dd>
                      {st
                        ? st.gyroSign === 0
                          ? "belum diketahui"
                          : st.gyroSign > 0
                            ? "+"
                            : "−"
                        : "–"}
                    </dd>
                    <dt className="text-muted">Layar HP</dt>
                    <dd>{st?.extras.screen ?? "–"}</dd>
                    <dt className="text-muted">Jeda debounce</dt>
                    <dd>
                      {env
                        ? `${(env as { debounceMs?: number }).debounceMs ?? "–"} ms`
                        : "–"}
                    </dd>
                    {st?.lostPackets != null && (
                      <>
                        <dt className="text-muted">Paket hilang</dt>
                        <dd>{st.lostPackets}</dd>
                      </>
                    )}
                  </dl>
                </Disclosure>

                <div className="mt-3 grid grid-cols-3 gap-2">
                  {st?.phase === "running" ? (
                    <Button
                      variant="danger"
                      size="sm"
                      icon={PauseCircle}
                      onClick={() => onPause(p.deviceId)}
                    >
                      Jeda
                    </Button>
                  ) : (
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={PauseCircle}
                      disabled
                    >
                      Jeda
                    </Button>
                  )}
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={BellRing}
                    onClick={() => ping("chime", p.deviceId)}
                  >
                    {pinged === `chime:${p.deviceId}` ? "Terkirim" : "Bunyi"}
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={Search}
                    onClick={() => ping("find", p.deviceId)}
                  >
                    {pinged === `find:${p.deviceId}` ? "Terkirim" : "Cari HP"}
                  </Button>
                </div>
              </Card>
            </motion.div>
          );
        })}
      </div>

      {joints.length > 0 && (
        <Card
          title="Sudut sendi dari 2 HP"
          icon={Hand}
          actions={<Badge tone="warning">eksperimen</Badge>}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            {joints.map((j) => (
              <div
                key={`${j.joint.id}-${j.side}`}
                className="rounded-(--radius-control) bg-surface-2 p-3"
              >
                <div className="text-base font-semibold">
                  {j.joint.label} {SIDE_LABEL[j.side]}
                </div>
                {j.result.status === "ok" ? (
                  <>
                    <div className="text-3xl font-bold tabular-nums">
                      {j.result.angleDeg.toFixed(0)}°
                    </div>
                    <div className="text-sm text-muted tabular-nums">
                      {SEGMENTS[j.joint.proximal].label}{" "}
                      {j.result.proximalDeg.toFixed(0)}° ·{" "}
                      {SEGMENTS[j.joint.distal].label}{" "}
                      {j.result.distalDeg.toFixed(0)}°
                    </div>
                  </>
                ) : (
                  <div className="text-sm text-muted">
                    {j.result.status === "missing"
                      ? `Butuh HP di ${SEGMENTS[j.joint.proximal].label.toLowerCase()} dan ${SEGMENTS[j.joint.distal].label.toLowerCase()} sisi yang sama.`
                      : j.result.status === "stale"
                        ? "Data dari salah satu HP telat."
                        : "Dua HP-nya harus udah kalibrasi dan jalan."}
                  </div>
                )}
              </div>
            ))}
          </div>
          <p className="mt-3 text-sm text-muted">
            Perkiraan = kemiringan lengan bawah dikurangi lengan atas,
            anggapannya dua-duanya gerak di satu bidang dan dikalibrasi di
            posisi awal yang sama. Cuma tampilan, batas aman tetap dicek di tiap
            HP. Belum divalidasi tim.
          </p>
        </Card>
      )}

      {dupes.map((d) => (
        <Alert
          key={`${d.placement.segment}-${d.placement.side}`}
          tone="warning"
          title={`${d.devices.length} HP di ${placementLabel(d.placement)} berbeda ${d.diffDeg.toFixed(0)}°`}
        >
          HP di bagian tubuh yang sama harusnya baca sudut yang mirip. Kalau
          bedanya jauh, biasanya talinya geser atau HP-nya miring.
        </Alert>
      ))}

      {feed.length > 0 && (
        <Card title="Lewat batas (sesi live ini)" icon={Activity}>
          <ul className="space-y-1 text-base tabular-nums">
            {feed.slice(0, 12).map((b) => {
              const peer = phonePeers.find((p) => p.deviceId === b.deviceId);
              return (
                <li key={`${b.deviceId}-${b.at}`}>
                  {new Date(b.at).toLocaleTimeString("id-ID")} ·{" "}
                  {peer?.placement ? placementLabel(peer.placement) : "HP"} ·{" "}
                  {b.kind === "angle" ? "sudut" : "kecepatan"}{" "}
                  {b.value.toFixed(0)} (batas {b.limit})
                </li>
              );
            })}
          </ul>
          <div className="mt-2">
            <ExampleBadge />
          </div>
        </Card>
      )}

      <Disclosure title="Arti semua kondisi HP" icon={Info}>
        <ul className="grid gap-2 sm:grid-cols-2">
          {(Object.keys(CONDITIONS) as CondCode[]).map((code) => (
            <li key={code} className="flex gap-2 text-sm">
              <span className="shrink-0">
                <Badge tone={BADGE[CONDITIONS[code].tone]}>
                  {CONDITIONS[code].label}
                </Badge>
              </span>
              <span className="text-muted">{CONDITIONS[code].hint}</span>
            </li>
          ))}
        </ul>
      </Disclosure>
    </div>
  );
}
