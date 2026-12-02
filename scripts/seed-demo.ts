// DEMO DATA ONLY. Fills a staff account with fictional patients and SYNTHETIC sessions so the
// dashboard, the triage list, the archive and the Theil–Sen / SPARC numbers have something to show.
// Every number here is made up to exercise the UI, not measured on anyone, and every limit is
// ILLUSTRATIVE (the therapist sets real ones). Names carry no "(demo)" label any more (team
// decision 29 Nov 2026); seeded patients are marked in Supabase app_metadata
// (created_by: "seed-demo") and by their exact names below.
// Re-running replaces the previous seeded patients of that nurse (same names, or the old
// "(demo)" suffix from earlier seeds).
//
//   bun --env-file=.env.local scripts/seed-demo.ts demo.perawat@rehat-demo.invalid
import { randomBytes, randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { createClient } from "@supabase/supabase-js";
import {
  type AlertStatus,
  type PatientCareStatus,
  PrismaClient,
} from "../src/generated/prisma/client";

const email = process.argv[2];
if (!email) throw new Error("Pakai: seed-demo.ts <email staf>");
const url = process.env.NEXT_PUBLIC_SUPABASE_URL as string;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY as string;
const admin = createClient(url, key, {
  auth: { autoRefreshToken: false, persistSession: false },
}).auth.admin;
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL as string }),
});

const DAY = 86_400_000;
const now = Date.now();
// Deterministic pseudo-random so the demo looks the same every run.
let seed = 42;
const rnd = () => {
  seed = (seed * 1103515245 + 12345) % 2 ** 31;
  return seed / 2 ** 31;
};

type Slug = "shoulder-flexion" | "elbow-flexion";

// Same catalog names as prisma/seed.ts, so running either seed first works.
const CATALOG: Record<Slug, string> = {
  "shoulder-flexion": "Angkat lengan (fleksi bahu)",
  "elbow-flexion": "Tekuk siku di meja (fleksi siku)",
};

// ILLUSTRATIVE limits per exercise, not clinical. Same for every seeded patient on purpose.
const ENVELOPE: Record<Slug, { maxAngleDeg: number; maxVelDegPerS: number }> = {
  "shoulder-flexion": { maxAngleDeg: 100, maxVelDegPerS: 120 },
  "elbow-flexion": { maxAngleDeg: 110, maxVelDegPerS: 100 },
};

type Pattern = {
  name: string;
  /** Scenario in one line, printed by the script so the team knows what each patient shows. */
  story: string;
  exercises: Slug[];
  /** Days ago with a session (each exercise gets one session that day). */
  days: number[];
  /** Synthetic peak angle at day 0 and its change per day (positive = rising toward today). */
  base: number;
  slopePerDay: number;
  angleBreachDays?: number[];
  velBreachDays?: number[];
  cannotDays?: number[];
  postponedDays?: number[];
  /** Share of sessions logged by the caregiver instead of the patient. Default 0.3. */
  caregiverShare?: number;
  /** Alerts tied to the session on that day. */
  alerts?: { day: number; status: AlertStatus }[];
  /** Patient notes on some sessions (difficulty 1–5, as in the sync schema). */
  feedback?: { day: number; difficulty: number; note?: string }[];
  review?: string;
  help?: boolean;
  /** No envelope and no sessions: the "program not finished" flag. */
  noEnvelope?: boolean;
  careStatus?: PatientCareStatus;
  careStatusNote?: string;
  careStatusDaysAgo?: number;
  emergencyContact?: { name: string; phoneE164: string };
};

// Phone numbers use the 0812-0000-xxxx block so they never reach a real person by accident.
const PATTERNS: Pattern[] = [
  {
    name: "Bu Sri",
    story: "rutin, sudut puncak naik pelan, ada catatan terapis",
    exercises: ["shoulder-flexion"],
    days: [0, 1, 2, 3, 5, 6, 8, 9, 10, 12, 14, 16, 19, 21, 23, 26],
    base: 70,
    slopePerDay: 0.6,
    feedback: [{ day: 2, difficulty: 2, note: "Hari ini lancar." }],
    review: "Latihan rutin. Program dilanjutkan seperti sekarang.",
    emergencyContact: { name: "Rina (anak)", phoneE164: "+6281200000101" },
  },
  {
    name: "Pak Budi",
    story: "5 hari terakhir nggak latihan, dua kali 'nggak bisa', puncak turun",
    exercises: ["shoulder-flexion"],
    days: [5, 6, 8, 10, 13, 15, 18, 22],
    base: 85,
    slopePerDay: -1.1, // older sessions higher -> recent peaks lower
    cannotDays: [5, 6],
    feedback: [
      { day: 5, difficulty: 5, note: "Lengan berat, nggak kuat angkat." },
    ],
  },
  {
    name: "Bu Wati",
    story:
      "lewat batas sudut 3 hari berturut-turut, peringatan L2 belum dibaca, minta bantuan",
    exercises: ["shoulder-flexion"],
    days: [0, 1, 2, 4, 6, 9, 11, 13, 16, 20],
    base: 95,
    slopePerDay: -0.2,
    angleBreachDays: [0, 1, 2],
    alerts: [
      { day: 0, status: "PENDING" },
      { day: 1, status: "ACKNOWLEDGED" },
    ],
    help: true,
    emergencyContact: { name: "Pak Dedi (suami)", phoneE164: "+6281200000102" },
  },
  {
    name: "Pak Joko",
    story: "pasien baru, program belum ada batas, belum ada sesi",
    exercises: ["shoulder-flexion"],
    days: [],
    base: 0,
    slopePerDay: 0,
    noEnvelope: true,
  },
  {
    name: "Bu Ani",
    story:
      "tekuk siku, gerak terlalu cepat beberapa kali, satu peringatan ditandai salah",
    exercises: ["elbow-flexion"],
    days: [0, 1, 3, 4, 6, 7, 9, 11, 14, 17],
    base: 95,
    slopePerDay: 0.3,
    velBreachDays: [1, 4, 7],
    alerts: [
      { day: 1, status: "ACKNOWLEDGED" },
      { day: 4, status: "FALSE_ALARM" },
    ],
    feedback: [
      { day: 4, difficulty: 3, note: "HP-nya geser di lengan, jadi bunyi." },
    ],
  },
  {
    name: "Pak Darto",
    story: "sering ditunda, hampir semua dicatat pendamping, terasa berat",
    exercises: ["shoulder-flexion"],
    days: [0, 1, 2, 3, 4, 5, 7, 8, 10, 12, 15, 18],
    base: 65,
    slopePerDay: 0.1,
    postponedDays: [1, 3, 4, 8],
    caregiverShare: 0.9,
    feedback: [
      { day: 0, difficulty: 4, note: "Capek habis kontrol ke puskesmas." },
      { day: 2, difficulty: 4 },
    ],
    emergencyContact: { name: "Bu Tini (istri)", phoneE164: "+6281200000103" },
  },
  {
    name: "Bu Lastri",
    story: "baru mulai 3 hari lalu, dua latihan (bahu + siku)",
    exercises: ["shoulder-flexion", "elbow-flexion"],
    days: [0, 1, 2],
    base: 60,
    slopePerDay: 1.5,
    feedback: [
      { day: 2, difficulty: 3, note: "Masih bingung pasang HP di lengan." },
    ],
  },
  {
    name: "Pak Slamet",
    story: "arsip: selesai program, lanjut latihan mandiri",
    exercises: ["shoulder-flexion"],
    days: [30, 31, 33, 35, 37, 40, 42, 45],
    base: 90,
    slopePerDay: 0.4,
    careStatus: "SELF_MANAGED",
    careStatusNote: "Program selesai, latihan mandiri di rumah.",
    careStatusDaysAgo: 28,
    review: "Program selesai. Pasien lanjut latihan mandiri.",
  },
  {
    name: "Bu Yati",
    story: "arsip: dirujuk ke fasilitas lain",
    exercises: ["elbow-flexion"],
    days: [20, 22, 25, 27],
    base: 80,
    slopePerDay: 0,
    careStatus: "TRANSFERRED",
    careStatusNote: "Dirujuk ke RS lain.",
    careStatusDaysAgo: 18,
  },
];

async function removeOld(nurseId: string) {
  const old = await prisma.profile.findMany({
    where: {
      therapistId: nurseId,
      OR: [
        { displayName: { endsWith: "(demo)" } },
        { displayName: { in: PATTERNS.map((p) => p.name) } },
      ],
    },
    select: { id: true },
  });
  for (const o of old) {
    await prisma.auditLog
      .deleteMany({ where: { patientId: o.id } })
      .catch(() => {});
    await prisma.alert.deleteMany({ where: { patientId: o.id } });
    await prisma.rehabSession.deleteMany({ where: { patientId: o.id } });
    await prisma.scheduledSession.deleteMany({ where: { patientId: o.id } });
    await prisma.program.deleteMany({ where: { patientId: o.id } });
    // Reviews and emergency contacts cascade with the profile.
    await prisma.profile.delete({ where: { id: o.id } });
    await admin.deleteUser(o.id).catch(() => {});
  }
}

async function main() {
  const staff = (await admin.listUsers({ perPage: 1000 })).data.users.find(
    (u) => u.email === email,
  );
  if (!staff)
    throw new Error("Staf tidak ditemukan. Jalankan make-staff.ts dulu.");
  const nurseId = staff.id;

  await removeOld(nurseId);

  const exerciseId = {} as Record<Slug, string>;
  for (const [slug, name] of Object.entries(CATALOG) as [Slug, string][]) {
    const row = await prisma.exercise.upsert({
      where: { slug },
      update: {},
      create: { slug, name },
    });
    exerciseId[slug] = row.id;
  }

  for (const p of PATTERNS) {
    const { data, error } = await admin.createUser({
      email: `p-${randomBytes(9).toString("hex")}@pasien.rehat.invalid`,
      password: randomBytes(24).toString("base64url"),
      email_confirm: true,
      app_metadata: { created_by: "seed-demo" },
    });
    if (error || !data.user) throw error;
    const pid = data.user.id;
    await prisma.profile.create({
      data: {
        id: pid,
        role: "PATIENT",
        displayName: p.name,
        therapistId: nurseId,
        ...(p.careStatus
          ? {
              careStatus: p.careStatus,
              careStatusNote: p.careStatusNote,
              careStatusAt: new Date(now - (p.careStatusDaysAgo ?? 0) * DAY),
            }
          : {}),
      },
    });
    if (p.emergencyContact)
      await prisma.emergencyContact.create({
        data: {
          ...p.emergencyContact,
          consentAt: new Date(now - 30 * DAY),
          patientId: pid,
        },
      });

    const program = await prisma.program.create({
      data: {
        title: "Program lengan",
        active: !p.careStatus,
        patientId: pid,
        therapistId: nurseId,
      },
    });

    for (const [position, slug] of p.exercises.entries()) {
      const pe = await prisma.planExercise.create({
        data: { position, programId: program.id, exerciseId: exerciseId[slug] },
      });
      if (p.noEnvelope) continue; // no envelope, no sessions -> flags show it
      const env = ENVELOPE[slug];
      await prisma.safetyEnvelope.create({
        data: {
          planExerciseId: pe.id,
          version: 1,
          ...env,
          debounceMs: 300,
          onBreach: "CUE_AND_PAUSE",
          notifyCaregiver: true,
          createdById: nurseId,
        },
      });

      // Second exercise starts a bit lower so the two lines do not overlap on the chart.
      const offset = position * -15;
      for (const d of p.days) {
        const startedAt = new Date(
          now - d * DAY - 3600_000 * (8 + rnd() * 6) + position * 600_000,
        );
        const status = p.cannotDays?.includes(d)
          ? "CANNOT_DO"
          : p.postponedDays?.includes(d)
            ? "POSTPONED"
            : "COMPLETED";
        const done = status === "COMPLETED";
        const angleBreaches =
          done && p.angleBreachDays?.includes(d)
            ? 1 + Math.floor(rnd() * 2)
            : 0;
        const velBreaches = done && p.velBreachDays?.includes(d) ? 1 : 0;
        const peak = p.base + offset - p.slopePerDay * d + (rnd() - 0.5) * 6;
        const fb =
          position === 0 ? p.feedback?.find((f) => f.day === d) : undefined;
        const sid = randomUUID();

        const breaches = [
          ...Array.from({ length: angleBreaches }, (_, i) => ({
            kind: "ANGLE" as const,
            value: env.maxAngleDeg + 4 + i * 2,
            limit: env.maxAngleDeg,
            heldMs: 400,
            occurredAt: new Date(startedAt.getTime() + 60_000 * (i + 1)),
          })),
          ...Array.from({ length: velBreaches }, () => ({
            kind: "VELOCITY" as const,
            value: env.maxVelDegPerS + 15 + Math.round(rnd() * 20),
            limit: env.maxVelDegPerS,
            heldMs: 350,
            occurredAt: new Date(startedAt.getTime() + 90_000),
          })),
        ];

        await prisma.rehabSession
          .create({
            data: {
              id: sid,
              status,
              reportedBy:
                rnd() < (p.caregiverShare ?? 0.3) ? "CAREGIVER" : "PATIENT",
              startedAt,
              endedAt: done
                ? new Date(startedAt.getTime() + 300_000)
                : startedAt,
              envelopeVersion: 1,
              patientId: pid,
              reporterId: pid,
              planExerciseId: pe.id,
              ...(done
                ? {
                    attempt: {
                      create: {
                        reps: 8 + Math.floor(rnd() * 6),
                        activeMs: 180_000 + Math.floor(rnd() * 120_000),
                        maxAngleDeg: Math.round(peak * 10) / 10,
                        maxVelDegPerS: velBreaches
                          ? breaches[breaches.length - 1].value
                          : 60 + Math.round(rnd() * 30),
                        pauses: breaches.length ? 1 : 0,
                        sparcMedian:
                          Math.round((-1.5 - rnd() * 1.2) * 100) / 100,
                        peakCv: Math.round(rnd() * 15) / 100,
                        peakTrendDeg: Math.round((rnd() - 0.5) * 10),
                      },
                    },
                  }
                : {}),
              ...(fb
                ? {
                    feedback: {
                      create: { difficulty: fb.difficulty, note: fb.note },
                    },
                  }
                : {}),
              breaches: { create: breaches },
            },
            include: { breaches: true },
          })
          .then(async (s) => {
            const alert =
              position === 0 ? p.alerts?.find((a) => a.day === d) : undefined;
            if (!alert) return;
            await prisma.alert.create({
              data: {
                level: "L2",
                status: alert.status,
                createdAt: new Date(startedAt.getTime() + 61_000),
                acknowledgedAt:
                  alert.status === "ACKNOWLEDGED" ||
                  alert.status === "FALSE_ALARM"
                    ? new Date(startedAt.getTime() + 300_000)
                    : null,
                patientId: pid,
                sessionId: s.id,
                breachEventId: s.breaches[0]?.id ?? null,
              },
            });
          });
      }
    }

    if (p.review)
      await prisma.therapistReview.create({
        data: { note: p.review, patientId: pid, therapistId: nurseId },
      });
    if (p.help)
      await prisma.auditLog.create({
        data: {
          actorId: pid,
          patientId: pid,
          action: "help.request",
          entityType: "Profile",
          entityId: pid,
        },
      });
    console.log(`+ ${p.name}: ${p.days.length} hari — ${p.story}`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
