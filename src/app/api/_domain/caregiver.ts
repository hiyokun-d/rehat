// Caregiver (pendamping) side: which patients I'm linked to, and a read-only report for one of
// them. Every read checks the relationship itself (OWASP A01 / BOLA): a caregiver sees a patient
// only through an ACTIVE, consented, non-deleted CareLink. Anything else is 403, which is the
// authorization test AGENTS.md requires ("caregiver A requesting patient B -> 403").
//
// What the report deliberately does NOT contain:
// - therapist notes (TherapistReview): written for clinicians, not cleared for family to read.
//   ASSUMPTION; ask therapists in the interviews before exposing them.
// - any score, completion % as "progress", or recovery wording. Session status is a log of what
//   happened (AGENTS.md: adherence is not a recovery indicator).
// - raw sensor data (never stored anyway).
import { z } from "zod";
import type { Profile } from "@/generated/prisma/client";
import { CareLinkStatus, Role } from "@/generated/prisma/enums";
import { HttpError } from "@/lib/auth/http";
import type { prisma } from "@/lib/prisma";

type Db = typeof prisma;

export const NOT_LINKED = "Kamu belum nyambung ke pasien ini.";
/** How far back the report looks. 14 days = this week + last week for a side-by-side. */
export const REPORT_DAYS = 14;
const DAY_MS = 86_400_000;

export const patientIdSchema = z.uuid();

const activeLink = (caregiverId: string, patientId?: string) => ({
  caregiverId,
  ...(patientId ? { patientId } : {}),
  status: CareLinkStatus.ACTIVE,
  consentAt: { not: null },
  deletedAt: null,
  patient: { deletedAt: null, role: Role.PATIENT },
});

function requireCaregiver(actor: Profile) {
  if (actor.role !== Role.CAREGIVER)
    throw new HttpError(403, "Cuma buat akun pendamping.");
}

/** Throws 403 unless `caregiver` has an active, consented link to `patientId`. */
export async function requireLinked(
  db: Db,
  caregiver: Profile,
  patientId: string,
) {
  requireCaregiver(caregiver);
  const link = await db.careLink.findFirst({
    where: activeLink(caregiver.id, patientId),
    select: { patient: { select: { id: true, displayName: true } } },
  });
  if (!link) throw new HttpError(403, NOT_LINKED);
  return link.patient;
}

/** Active links (data visible) and pending ones (code entered, waiting for consent). */
export async function myLinks(db: Db, caregiver: Profile) {
  requireCaregiver(caregiver);
  const rows = await db.careLink.findMany({
    where: {
      caregiverId: caregiver.id,
      status: { in: [CareLinkStatus.ACTIVE, CareLinkStatus.PENDING] },
      deletedAt: null,
      patient: { deletedAt: null, role: Role.PATIENT },
    },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      status: true,
      consentAt: true,
      acceptedAt: true,
      patient: { select: { id: true, displayName: true } },
    },
  });
  return rows.map((r) => ({
    linkId: r.id,
    // PENDING, or ACTIVE without consent (should not happen), both mean "no access yet".
    active: r.status === CareLinkStatus.ACTIVE && r.consentAt !== null,
    since: r.consentAt ?? r.acceptedAt,
    // A pending link shows no patient data, not even the name, until consent.
    patient:
      r.status === CareLinkStatus.ACTIVE && r.consentAt !== null
        ? r.patient
        : null,
  }));
}

export async function caregiverReport(
  db: Db,
  caregiver: Profile,
  patientId: string,
  now = Date.now(),
) {
  const patient = await requireLinked(db, caregiver, patientId);
  const since = new Date(now - REPORT_DAYS * DAY_MS);

  const [program, sessions, alerts] = await Promise.all([
    db.program.findFirst({
      where: { patientId, active: true, deletedAt: null },
      select: {
        title: true,
        planExercises: {
          where: { deletedAt: null },
          orderBy: { position: "asc" },
          select: {
            id: true,
            exercise: { select: { slug: true, name: true } },
            envelopes: {
              orderBy: { version: "desc" },
              take: 1,
              select: {
                maxAngleDeg: true,
                maxVelDegPerS: true,
                onBreach: true,
                createdAt: true,
              },
            },
          },
        },
      },
    }),
    db.rehabSession.findMany({
      where: { patientId, deletedAt: null, startedAt: { gte: since } },
      orderBy: [{ startedAt: "desc" }, { id: "desc" }],
      take: 100,
      select: {
        id: true,
        status: true,
        reportedBy: true,
        startedAt: true,
        endedAt: true,
        planExerciseId: true,
        envelope: { select: { maxAngleDeg: true, maxVelDegPerS: true } },
        planExercise: {
          select: { exercise: { select: { slug: true, name: true } } },
        },
        attempt: {
          select: {
            reps: true,
            activeMs: true,
            maxAngleDeg: true,
            maxVelDegPerS: true,
            pauses: true,
          },
        },
        feedback: { select: { difficulty: true, note: true } },
        _count: { select: { breaches: { where: { deletedAt: null } } } },
      },
    }),
    db.alert.findMany({
      where: { patientId, deletedAt: null, createdAt: { gte: since } },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: {
        id: true,
        level: true,
        status: true,
        createdAt: true,
        breachEvent: {
          select: { kind: true, value: true, limit: true, heldMs: true },
        },
        session: {
          select: {
            planExercise: {
              select: { exercise: { select: { slug: true, name: true } } },
            },
          },
        },
      },
    }),
  ]);

  return {
    patient,
    windowDays: REPORT_DAYS,
    generatedAt: new Date(now).toISOString(),
    exercises: (program?.planExercises ?? []).map((pe) => ({
      planExerciseId: pe.id,
      slug: pe.exercise.slug,
      name: pe.exercise.name,
      limit: pe.envelopes[0] ?? null,
    })),
    sessions: sessions.map((s) => ({
      id: s.id,
      status: s.status,
      reportedBy: s.reportedBy,
      startedAt: s.startedAt,
      endedAt: s.endedAt,
      planExerciseId: s.planExerciseId,
      exercise: s.planExercise.exercise,
      limit: s.envelope,
      attempt: s.attempt,
      feedback: s.feedback,
      breaches: s._count.breaches,
    })),
    alerts: alerts.map((a) => ({
      id: a.id,
      level: a.level,
      status: a.status,
      createdAt: a.createdAt,
      breach: a.breachEvent,
      exercise: a.session.planExercise.exercise,
    })),
  };
}

export type CaregiverReport = Awaited<ReturnType<typeof caregiverReport>>;
export type CaregiverLinks = Awaited<ReturnType<typeof myLinks>>;
