// Every state a connected phone can be in, as the nurse should read it. Pure, so it is tested and
// the dashboard, the character and the legend all use the same rules.
//
// One PRIMARY condition (the most important thing about this phone right now) plus EXTRAS
// (secondary facts such as low battery). Order of primary, most severe first:
//   lost-while-running > sensor-lost > breach > near-limit > paused > calibrating > running
//   > idle > waiting > offline
// "Not monitored = not safe" (AGENTS.md): a phone that stops reporting while running is the top
// danger, because nobody can see what it measures.
//
// Thresholds here are DISPLAY rules, not clinical: "near" = 85% of the therapist's limit (a heads-up
// colour), "slow" = under 20 samples/s (a technical data-quality warning), "battery low" = 15%.
// All ILLUSTRATIVE and changeable by the team.
import type { PhoneState } from "@/lib/rehab/messages";

export const STALE_MS = 2000;
export const RECENT_BREACH_MS = 4000;
export const NEAR_FRACTION = 0.85;
export const SLOW_HZ = 20;
export const LOW_BATTERY = 0.15;

export type CondCode =
  | "lost-while-running"
  | "sensor-lost"
  | "breach"
  | "near-limit"
  | "paused"
  | "calibrating"
  | "running"
  | "idle"
  | "waiting"
  | "offline"
  // extras
  | "battery-low"
  | "charging"
  | "slow-rate"
  | "no-placement"
  | "replay"
  | "packets-lost";

export type CondTone = "danger" | "warning" | "ok" | "info" | "muted";

export interface Cond {
  code: CondCode;
  tone: CondTone;
  label: string;
  hint: string;
}

/** Every condition with its wording, for the legend and for lookups. */
export const CONDITIONS: Record<CondCode, Omit<Cond, "code">> = {
  "lost-while-running": {
    tone: "danger",
    label: "Nggak terpantau",
    hint: "Lagi latihan tapi data berhenti lebih dari 2 detik. HP otomatis jeda kalau sensornya hilang.",
  },
  "sensor-lost": {
    tone: "danger",
    label: "Sensor hilang",
    hint: "Sensor gerak HP berhenti (layar kekunci, app ditutup, atau izin dicabut). Latihan dijeda.",
  },
  breach: {
    tone: "danger",
    label: "Lewat batas",
    hint: "Lewat batas dari terapis. HP kasih suara, dan jeda kalau diatur begitu.",
  },
  "near-limit": {
    tone: "warning",
    label: "Dekat batas",
    hint: "Udah di atas 85% batas terapis. Cuma tanda warna, bukan peringatan.",
  },
  paused: {
    tone: "warning",
    label: "Dijeda",
    hint: "Latihan berhenti sebentar (sama pasien, terapis, atau otomatis).",
  },
  calibrating: {
    tone: "info",
    label: "Kalibrasi",
    hint: "Pasien diam di posisi awal beberapa detik biar sudut nol-nya pas.",
  },
  running: {
    tone: "ok",
    label: "Latihan",
    hint: "Sensor jalan, sudut masih dalam batas.",
  },
  idle: {
    tone: "muted",
    label: "Siap",
    hint: "HP kebuka di layar awal, belum mulai latihan.",
  },
  waiting: {
    tone: "muted",
    label: "Menunggu data",
    hint: "HP udah nyambung tapi belum kirim data.",
  },
  offline: {
    tone: "muted",
    label: "Nggak aktif",
    hint: "Nggak ada data baru. Mungkin app-nya ditutup atau internet putus.",
  },
  "battery-low": {
    tone: "warning",
    label: "Baterai lemah",
    hint: "Di bawah 15% dan nggak dicas. Sesi bisa putus.",
  },
  charging: {
    tone: "info",
    label: "Dicas",
    hint: "HP sedang dicas.",
  },
  "slow-rate": {
    tone: "warning",
    label: "Data lambat",
    hint: "Kurang dari 20 sampel per detik. Sudut bisa kurang akurat, tutup app lain dulu.",
  },
  "no-placement": {
    tone: "info",
    label: "Letak belum dipilih",
    hint: "Pasien belum pilih HP dipasang di mana.",
  },
  replay: {
    tone: "info",
    label: "Data rekaman",
    hint: "Lagi muter rekaman, bukan sensor langsung.",
  },
  "packets-lost": {
    tone: "warning",
    label: "Paket hilang",
    hint: "Sebagian data dari sensor Bluetooth hilang.",
  },
};

const mk = (code: CondCode): Cond => ({ code, ...CONDITIONS[code] });

export interface ConditionInput {
  state: PhoneState | null;
  receivedAt: number;
  lastBreachAt: number | null;
  hasPlacement: boolean;
}

export function phoneCondition(
  { state: st, receivedAt, lastBreachAt, hasPlacement }: ConditionInput,
  now: number,
): { primary: Cond; extras: Cond[] } {
  const extras: Cond[] = [];
  if (!hasPlacement) extras.push(mk("no-placement"));
  if (!st) return { primary: mk("waiting"), extras };

  const stale = now - receivedAt > STALE_MS;
  const env = st.config.envelope;
  const running = st.phase === "running";

  const b = st.extras?.battery;
  if (b && b.level < LOW_BATTERY && !b.charging) extras.push(mk("battery-low"));
  if (b?.charging) extras.push(mk("charging"));
  if (running && !stale && st.rate.hz > 0 && st.rate.hz < SLOW_HZ)
    extras.push(mk("slow-rate"));
  if (st.source === "replay") extras.push(mk("replay"));
  if ((st.lostPackets ?? 0) > 0) extras.push(mk("packets-lost"));

  let primary: CondCode;
  if (stale) primary = running ? "lost-while-running" : "offline";
  else if (st.sensor === "lost") primary = "sensor-lost";
  else if (
    (lastBreachAt !== null && now - lastBreachAt < RECENT_BREACH_MS) ||
    (running &&
      (st.angleDeg > env.maxAngleDeg || st.velDegS > env.maxVelDegPerS))
  )
    primary = "breach";
  else if (
    running &&
    (st.angleDeg >= NEAR_FRACTION * env.maxAngleDeg ||
      st.velDegS >= NEAR_FRACTION * env.maxVelDegPerS)
  )
    primary = "near-limit";
  else if (st.phase === "paused") primary = "paused";
  else if (st.phase === "calibrating") primary = "calibrating";
  else if (running) primary = "running";
  else primary = "idle";
  return { primary: mk(primary), extras };
}

const SEVERITY: CondCode[] = [
  "lost-while-running",
  "sensor-lost",
  "breach",
  "near-limit",
  "paused",
  "calibrating",
  "running",
  "idle",
  "waiting",
  "offline",
];

/** The worst primary among several phones (for the patient-level mood of the character). */
export function worst(conds: Cond[]): Cond | null {
  let best: Cond | null = null;
  for (const c of conds)
    if (!best || SEVERITY.indexOf(c.code) < SEVERITY.indexOf(best.code))
      best = c;
  return best;
}
