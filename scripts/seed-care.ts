// DEMO / JUDGING ONLY. Seeds the caregiver side:
//   - a caregiver (pendamping) login, "Mas Rusdi", with ACTIVE, consented CareLinks to the judges'
//     demo patient and to a few of seed-demo.ts's patients (if that seed was run),
//   - 14 days of SYNTHETIC history for the judges' demo patient, so /care's list, report, chart,
//     replay and alerts all have something to show: done / postponed / cannot-do days, sessions
//     near and over the limit, alerts in every status, some sessions logged by the caregiver.
// Every number is made up to exercise the UI, not measured on anyone. Limits are whatever the
// therapist's envelope in the DB says (seed-judges sets ILLUSTRATIVE ones).
//
// Re-runnable: the caregiver's password is reset, links are re-created, and the seeded sessions
// use fixed ids derived from the patient id, so a second run replaces them instead of adding more.
//
//   bun --env-file=.env.local scripts/seed-care.ts
import { createHash, randomBytes } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { createClient } from "@supabase/supabase-js";
import { PrismaClient } from "../src/generated/prisma/client";

const CAREGIVER = {
  email: "juri.pendamping@rehat-demo.invalid",
  name: "Mas Rusdi",
};
/** seed-demo.ts patients the caregiver also follows, so the list has several cards. */
const ALSO_FOLLOW = ["Pak Darto", "Bu Ani", "Bu Lastri"];

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const db = process.env.DIRECT_URL;
const patientEmail =
  process.env.NEXT_PUBLIC_DEMO_PATIENT_EMAIL ??
  "juri.pasien@rehat-demo.invalid";
if (!url || !key || !db)
  throw new Error("Env Supabase belum lengkap (.env.local).");
const admin = createClient(url, key, {
  auth: { autoRefreshToken: false, persistSession: false },
}).auth.admin;
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: db }),
});

const DAY = 86_400_000;
const now = Date.now();

/** Stable uuid-shaped id from a string, so re-runs hit the same rows. */
function fixedId(s: string) {
  const h = createHash("sha256").update(s).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

async function findUser(email: string) {
  for (let page = 1; page < 50; page++) {
    const { data, error } = await admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const u = data.users.find((x) => x.email === email);
    if (u) return u;
    if (data.users.length < 200) break;
  }
  return null;
}

async function ensureUser(email: string) {
  const password = randomBytes(12).toString("base64url");
  const u = await findUser(email);
  if (u) {
    const r = await admin.updateUserById(u.id, { password });
    if (r.error) throw r.error;
    return { id: u.id, password };
  }
  const { data, error } = await admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: { created_by: "seed-care" },
  });
  if (error || !data.user) throw error ?? new Error("createUser gagal");
  return { id: data.user.id, password };
}

type Status = "COMPLETED" | "CANNOT_DO" | "POSTPONED";
interface Day {
  d: number;
  st: Status;
  /** Peak as a share of the therapist's limit (synthetic). */
  r?: number;
  by?: "CAREGIVER";
  breach?: "ANGLE" | "VELOCITY";
  alert?: "PENDING" | "ACKNOWLEDGED" | "FALSE_ALARM";
  fb?: { difficulty: number; note?: string };
}

// Two weeks that tell a story: steady sessions, a couple of over-limit days with alerts in each
// status, some postponed / cannot-do days, and the caregiver logging when the patient was tired.
const PLAN: Day[] = [
  { d: 0, st: "COMPLETED", r: 0.88, by: "CAREGIVER" },
  {
    d: 1,
    st: "COMPLETED",
    r: 1.08,
    breach: "ANGLE",
    alert: "PENDING",
    fb: { difficulty: 4, note: "Semangat banget, kelewatan dikit." },
  },
  {
    d: 2,
    st: "POSTPONED",
    fb: { difficulty: 3, note: "Ada tamu, lanjut besok." },
  },
  { d: 3, st: "COMPLETED", r: 0.82 },
  { d: 4, st: "COMPLETED", r: 0.86, by: "CAREGIVER" },
  {
    d: 5,
    st: "CANNOT_DO",
    by: "CAREGIVER",
    fb: { difficulty: 5, note: "Bahu pegel dari pagi." },
  },
  { d: 6, st: "COMPLETED", r: 0.9 },
  { d: 8, st: "COMPLETED", r: 1.05, breach: "ANGLE", alert: "ACKNOWLEDGED" },
  { d: 9, st: "COMPLETED", r: 0.78, fb: { difficulty: 2 } },
  { d: 10, st: "COMPLETED", r: 0.75, by: "CAREGIVER" },
  { d: 12, st: "COMPLETED", r: 0.72 },
  {
    d: 13,
    st: "COMPLETED",
    r: 0.7,
    breach: "VELOCITY",
    alert: "FALSE_ALARM",
    fb: { difficulty: 3, note: "HP-nya geser di lengan." },
  },
];

async function seedHistory(patientId: string, caregiverId: string) {
  const program = await prisma.program.findFirst({
    where: { patientId, active: true, deletedAt: null },
    select: {
      planExercises: {
        where: { deletedAt: null },
        orderBy: { position: "asc" },
        select: {
          id: true,
          exercise: { select: { slug: true } },
          envelopes: { orderBy: { version: "desc" }, take: 1 },
        },
      },
    },
  });
  if (!program)
    throw new Error(
      "Pasien juri belum punya program. Jalankan seed-judges.ts dulu.",
    );

  let made = 0;
  for (const [pos, pe] of program.planExercises.entries()) {
    const env = pe.envelopes[0];
    if (!env) continue;
    for (const [i, day] of PLAN.entries()) {
      // The second exercise skips every other day and sits a bit lower, so the two differ.
      if (pos > 0 && i % 2 === 1) continue;
      const id = fixedId(`seed-care:${patientId}:${pe.id}:${i}`);
      // Replace on re-run: cascades to attempt, breaches, feedback and alerts.
      await prisma.rehabSession.deleteMany({ where: { id } });

      const startedAt = new Date(
        now - day.d * DAY - 3600_000 * (pos ? 3 : 1) - (i % 3) * 1800_000,
      );
      const done = day.st === "COMPLETED";
      const peak = done
        ? Math.round((day.r ?? 0.8) * (pos ? 0.95 : 1) * env.maxAngleDeg * 10) /
          10
        : 0;
      const vel =
        day.breach === "VELOCITY"
          ? Math.round(env.maxVelDegPerS * 1.15)
          : Math.round(env.maxVelDegPerS * (0.45 + (i % 4) * 0.08));
      const breach =
        done && day.breach
          ? {
              kind: day.breach,
              value: day.breach === "ANGLE" ? peak : vel,
              limit:
                day.breach === "ANGLE" ? env.maxAngleDeg : env.maxVelDegPerS,
              heldMs: 450,
              occurredAt: new Date(startedAt.getTime() + 95_000),
            }
          : null;
      const reporterId = day.by === "CAREGIVER" ? caregiverId : patientId;

      const s = await prisma.rehabSession.create({
        data: {
          id,
          status: day.st,
          reportedBy: day.by ?? "PATIENT",
          startedAt,
          endedAt: done
            ? new Date(startedAt.getTime() + 260_000 + (i % 3) * 40_000)
            : startedAt,
          envelopeVersion: env.version,
          patientId,
          reporterId,
          planExerciseId: pe.id,
          ...(done
            ? {
                attempt: {
                  create: {
                    reps: 7 + (i % 5),
                    activeMs: 170_000 + (i % 4) * 35_000,
                    maxAngleDeg: peak,
                    maxVelDegPerS: vel,
                    pauses: breach ? 1 : 0,
                  },
                },
              }
            : {}),
          ...(day.fb && pos === 0 ? { feedback: { create: day.fb } } : {}),
          ...(breach ? { breaches: { create: [breach] } } : {}),
        },
        include: { breaches: true },
      });
      if (day.alert && pos === 0)
        await prisma.alert.create({
          data: {
            level: "L2",
            status: day.alert,
            createdAt: new Date(startedAt.getTime() + 96_000),
            acknowledgedAt:
              day.alert === "PENDING"
                ? null
                : new Date(startedAt.getTime() + 900_000),
            patientId,
            caregiverId,
            sessionId: s.id,
            breachEventId: s.breaches[0]?.id ?? null,
          },
        });
      made++;
    }
  }
  return made;
}

async function link(caregiverId: string, patientId: string) {
  await prisma.careLink.updateMany({
    where: { caregiverId, patientId, status: { in: ["ACTIVE", "PENDING"] } },
    data: { status: "REVOKED", revokedAt: new Date() },
  });
  await prisma.careLink.create({
    data: {
      status: "ACTIVE",
      expiresAt: new Date(now + 365 * DAY),
      acceptedAt: new Date(now - 20 * DAY),
      consentAt: new Date(now - 20 * DAY),
      patientId,
      caregiverId,
      consentedById: patientId,
    },
  });
}

async function main() {
  const pu = await findUser(patientEmail);
  if (!pu)
    throw new Error(
      `Pasien juri (${patientEmail}) nggak ada. Jalankan seed-judges.ts dulu.`,
    );
  const patient = await prisma.profile.findUniqueOrThrow({
    where: { id: pu.id },
  });

  const cg = await ensureUser(CAREGIVER.email);
  await prisma.profile.upsert({
    where: { id: cg.id },
    update: {
      role: "CAREGIVER",
      displayName: CAREGIVER.name,
      therapistId: null,
      deletedAt: null,
    },
    create: { id: cg.id, role: "CAREGIVER", displayName: CAREGIVER.name },
  });

  await link(cg.id, patient.id);
  const others = patient.therapistId
    ? await prisma.profile.findMany({
        where: {
          role: "PATIENT",
          therapistId: patient.therapistId,
          displayName: { in: ALSO_FOLLOW },
          careStatus: "ACTIVE",
          deletedAt: null,
        },
        select: { id: true, displayName: true },
      })
    : [];
  for (const o of others) await link(cg.id, o.id);

  const made = await seedHistory(patient.id, cg.id);
  await prisma.auditLog.create({
    data: {
      actorId: null,
      patientId: patient.id,
      action: "demo.care_seeded",
      entityType: "Profile",
      entityId: cg.id,
      metadata: { via: "scripts/seed-care.ts", sessions: made },
    },
  });

  console.log(
    `+ ${CAREGIVER.name} nyambung ke: ${[patient.displayName, ...others.map((o) => o.displayName)].join(", ")}`,
  );
  console.log(`+ ${made} sesi 14 hari buat ${patient.displayName}`);
  console.log(
    "\nTempel ke .env.local (dan env Vercel), lalu restart dev server:\n",
  );
  console.log(`NEXT_PUBLIC_DEMO_CAREGIVER_EMAIL=${CAREGIVER.email}`);
  console.log(`NEXT_PUBLIC_DEMO_CAREGIVER_PASSWORD=${cg.password}`);
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
