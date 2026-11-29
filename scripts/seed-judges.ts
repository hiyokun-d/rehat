// DEMO / JUDGING ONLY. Creates (or resets) two demo logins for the hackathon judges:
//   - a nurse/therapist account, and
//   - a patient account linked to that nurse, with a program and an ILLUSTRATIVE envelope.
// Passwords are generated here and printed ONCE as env lines for .env.local / Vercel. They are
// shown to every visitor by the demo-login panel, so the accounts must only ever hold synthetic
// data. Run seed-demo.ts afterwards to give the nurse demo patients with history.
//
//   bun --env-file=.env.local scripts/seed-judges.ts
import { randomBytes } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { createClient } from "@supabase/supabase-js";
import { PrismaClient } from "../src/generated/prisma/client";

const NURSE = {
  email: "juri.perawat@rehat-demo.invalid",
  name: "Ners Demo (juri)",
};
const PATIENT = {
  email: "juri.pasien@rehat-demo.invalid",
  name: "Pasien Demo (juri)",
};

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const db = process.env.DIRECT_URL;
if (!url || !key || !db)
  throw new Error("Env Supabase belum lengkap (.env.local).");
const admin = createClient(url, key, {
  auth: { autoRefreshToken: false, persistSession: false },
}).auth.admin;
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: db }),
});

/** Find or create the auth user, and (re)set a fresh password so the printed one always works. */
async function ensureUser(email: string) {
  const password = randomBytes(12).toString("base64url");
  for (let page = 1; page < 50; page++) {
    const { data, error } = await admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const u = data.users.find((x) => x.email === email);
    if (u) {
      const r = await admin.updateUserById(u.id, { password });
      if (r.error) throw r.error;
      return { id: u.id, password };
    }
    if (data.users.length < 200) break;
  }
  const { data, error } = await admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: { created_by: "seed-judges" },
  });
  if (error || !data.user) throw error ?? new Error("createUser gagal");
  return { id: data.user.id, password };
}

async function main() {
  const ex = await prisma.exercise.findUnique({
    where: { slug: "shoulder-flexion" },
  });
  if (!ex)
    throw new Error(
      "Katalog latihan kosong. Jalankan make-staff.ts sekali dulu.",
    );

  const nurse = await ensureUser(NURSE.email);
  await prisma.profile.upsert({
    where: { id: nurse.id },
    update: { role: "THERAPIST", displayName: NURSE.name, therapistId: null },
    create: { id: nurse.id, role: "THERAPIST", displayName: NURSE.name },
  });

  const patient = await ensureUser(PATIENT.email);
  await prisma.profile.upsert({
    where: { id: patient.id },
    update: {
      role: "PATIENT",
      displayName: PATIENT.name,
      therapistId: nurse.id,
    },
    create: {
      id: patient.id,
      role: "PATIENT",
      displayName: PATIENT.name,
      therapistId: nurse.id,
    },
  });
  const hasProgram = await prisma.program.findFirst({
    where: { patientId: patient.id, active: true },
  });
  if (!hasProgram) {
    const program = await prisma.program.create({
      data: {
        title: "Program lengan (demo)",
        active: true,
        patientId: patient.id,
        therapistId: nurse.id,
      },
    });
    const pe = await prisma.planExercise.create({
      data: { position: 0, programId: program.id, exerciseId: ex.id },
    });
    // ILLUSTRATIVE limits, not clinical (same placeholder values as seed-demo.ts).
    await prisma.safetyEnvelope.create({
      data: {
        planExerciseId: pe.id,
        version: 1,
        maxAngleDeg: 100,
        maxVelDegPerS: 120,
        debounceMs: 300,
        onBreach: "CUE_AND_PAUSE",
        notifyCaregiver: true,
        createdById: nurse.id,
      },
    });
  }
  await prisma.auditLog.create({
    data: {
      actorId: null,
      patientId: patient.id,
      action: "demo.judges_seeded",
      entityType: "Profile",
      entityId: patient.id,
      metadata: { via: "scripts/seed-judges.ts" },
    },
  });

  console.log(
    "Tempel ke .env.local (dan env Vercel), lalu restart dev server:\n",
  );
  console.log(`NEXT_PUBLIC_DEMO_NURSE_EMAIL=${NURSE.email}`);
  console.log(`NEXT_PUBLIC_DEMO_NURSE_PASSWORD=${nurse.password}`);
  console.log(`NEXT_PUBLIC_DEMO_PATIENT_EMAIL=${PATIENT.email}`);
  console.log(`NEXT_PUBLIC_DEMO_PATIENT_PASSWORD=${patient.password}`);
  console.log(
    `\nData riwayat untuk dashboard perawat: bun --env-file=.env.local scripts/seed-demo.ts ${NURSE.email}`,
  );
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
