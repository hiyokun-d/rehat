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
import { resolveActiveEnvelope } from "@/lib/rehab/activeEnvelope";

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

/**
 * Throws 403 unless `actor` may read `patientId` here: a caregiver with an active, consented
 * link, or the patient themself (a family member using the patient's own login on a second
 * phone sees exactly what that login already sees in /phone; no new access).
 */
export async function requireLinked(
  db: Db,
  caregiver: Profile,
  patientId: string,
) {
  if (caregiver.role === Role.PATIENT) {
    if (caregiver.id !== patientId) throw new HttpError(403, NOT_LINKED);
    return { id: caregiver.id, displayName: caregiver.displayName };
  }
  requireCaregiver(caregiver);
  const link = await db.careLink.findFirst({
    where: activeLink(caregiver.id, patientId),
    select: { patient: { select: { id: true, displayName: true } } },
  });
  if (!link) throw new HttpError(403, NOT_LINKED);
  return link.patient;
}

/** Days the patient list summarises (this week). */
export const LIST_DAYS = 7;

/**
 * Small "report at a glance" per patient for the list screen. Call ONLY with ids the caller is
 * already allowed to see (myLinks filters to active links / self first). A log of what happened,
 * never a progress score (AGENTS.md).
 */
export async function patientSummaries(
  db: Db,
  ids: string[],
  now = Date.now(),
) {
  const out = new Map<
    string,
    {
      lastSessionAt: Date | null;
      week: { status: string; startedAt: Date; breaches: number }[];
      alerts7: number;
      last: {
        startedAt: Date;
        status: string;
        side: "LEFT" | "RIGHT";
        exercise: { slug: string; name: string };
        maxAngleDeg: number | null;
        limitDeg: number;
      } | null;
    }
  >();
  if (!ids.length) return out;
  const since = new Date(now - LIST_DAYS * DAY_MS);
  const [lastAt, week, alerts] = await Promise.all([
    db.rehabSession.groupBy({
      by: ["patientId"],
      where: { patientId: { in: ids }, deletedAt: null },
      _max: { startedAt: true },
    }),
    db.rehabSession.findMany({
      where: {
        patientId: { in: ids },
        deletedAt: null,
        startedAt: { gte: since },
      },
      orderBy: [{ startedAt: "desc" }, { id: "desc" }],
      take: 300,
      select: {
        patientId: true,
        status: true,
        startedAt: true,
        envelope: { select: { maxAngleDeg: true } },
        planExercise: {
          select: {
            side: true,
            exercise: { select: { slug: true, name: true } },
          },
        },
        attempt: { select: { maxAngleDeg: true } },
        _count: { select: { breaches: { where: { deletedAt: null } } } },
      },
    }),
    db.alert.groupBy({
      by: ["patientId"],
      where: {
        patientId: { in: ids },
        deletedAt: null,
        createdAt: { gte: since },
      },
      _count: { _all: true },
    }),
  ]);
  for (const id of ids)
    out.set(id, { lastSessionAt: null, week: [], alerts7: 0, last: null });
  for (const r of lastAt) {
    const o = out.get(r.patientId);
    if (o) o.lastSessionAt = r._max.startedAt;
  }
  for (const r of alerts) {
    const o = out.get(r.patientId);
    if (o) o.alerts7 = r._count._all;
  }
  for (const s of week) {
    const o = out.get(s.patientId);
    if (!o) continue;
    o.week.push({
      status: s.status,
      startedAt: s.startedAt,
      breaches: s._count.breaches,
    });
    // Newest first, so the first one with a measurement is "the last real session".
    if (!o.last && s.attempt)
      o.last = {
        startedAt: s.startedAt,
        status: s.status,
        side: s.planExercise.side ?? "RIGHT",
        exercise: s.planExercise.exercise,
        maxAngleDeg: s.attempt.maxAngleDeg,
        limitDeg: s.envelope.maxAngleDeg,
      };
  }
  return out;
}

/**
 * Who this login can look at, each with a summary. A caregiver: active links (+ pending ones,
 * which show no data). A patient: only themself.
 */
export async function myPatients(db: Db, actor: Profile, now = Date.now()) {
  const links =
    actor.role === Role.PATIENT
      ? [
          {
            linkId: "self",
            active: true,
            since: null,
            patient: { id: actor.id, displayName: actor.displayName },
          },
        ]
      : await myLinks(db, actor);
  const ids = links.flatMap((l) =>
    l.active && l.patient ? [l.patient.id] : [],
  );
  const sum = await patientSummaries(db, ids, now);
  return links.map((l) => ({
    ...l,
    summary: l.active && l.patient ? (sum.get(l.patient.id) ?? null) : null,
  }));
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
      patient: {
        select: {
          id: true,
          displayName: true,
          // The nurse/therapist who follows this patient. Today one per patient (Profile has a
          // single therapistId); sent as a list so the UI already handles several.
          therapist: { select: { id: true, displayName: true } },
        },
      },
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
        ? {
            id: r.patient.id,
            displayName: r.patient.displayName,
            nurses: r.patient.therapist ? [r.patient.therapist] : [],
          }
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
            side: true,
            activeEnvelopeVersion: true,
            exercise: { select: { slug: true, name: true } },
            envelopes: {
              orderBy: { version: "desc" },
              take: 20,
              select: {
                version: true,
                maxAngleDeg: true,
                maxVelDegPerS: true,
                targetReps: true,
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
          select: {
            side: true,
            exercise: { select: { slug: true, name: true } },
          },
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
              select: {
                side: true,
                exercise: { select: { slug: true, name: true } },
              },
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
      side: pe.side ?? "RIGHT",
      limit: resolveActiveEnvelope(pe.envelopes, pe.activeEnvelopeVersion),
    })),
    sessions: sessions.map((s) => ({
      id: s.id,
      status: s.status,
      reportedBy: s.reportedBy,
      startedAt: s.startedAt,
      endedAt: s.endedAt,
      planExerciseId: s.planExerciseId,
      side: s.planExercise.side ?? "RIGHT",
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
      side: a.session.planExercise.side ?? "RIGHT",
      exercise: a.session.planExercise.exercise,
    })),
  };
}

export type CaregiverReport = Awaited<ReturnType<typeof caregiverReport>>;
export type CaregiverLinks = Awaited<ReturnType<typeof myPatients>>;

/**
 * Caregiver (or the patient) asks the therapist to check / set the exercise limits. Rehat never
 * suggests a number itself (AGENTS.md: limits come from the therapist); this only tells the
 * therapist that someone at home is waiting, plus the plain facts from the report so they can
 * decide. Audited; pushed to the therapist's staff topic. Linked callers only (A -> B = 403).
 */
export async function requestLimitCheck(
  db: Db,
  actor: Profile,
  patientId: string,
  push: (staffId: string, payload: Record<string, unknown>) => Promise<unknown>,
) {
  const patient = await requireLinked(db, actor, patientId);
  const p = await db.profile.findUnique({
    where: { id: patient.id },
    select: { therapistId: true },
  });
  if (!p?.therapistId)
    throw new HttpError(409, "Pasien ini belum punya terapis di Rehat.");
  const row = await db.auditLog.create({
    data: {
      actorId: actor.id,
      patientId: patient.id,
      action: "limits.check_request",
      entityType: "Profile",
      entityId: patient.id,
    },
    select: { id: true, createdAt: true },
  });
  await push(p.therapistId, {
    requestId: row.id,
    patientId: patient.id,
    displayName: patient.displayName,
    by: actor.role === Role.PATIENT ? "PATIENT" : "CAREGIVER",
    at: row.createdAt.toISOString(),
  });
  return { requestId: row.id };
}
