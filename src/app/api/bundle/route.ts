import { z } from "zod";
import type { Profile } from "@/generated/prisma/client";
import { Role } from "@/generated/prisma/enums";
import { requireRole } from "@/lib/auth/guard";
import { json, jsonError } from "@/lib/auth/http";
import { prisma } from "@/lib/prisma";
import { buildBundle, sinceSchema } from "@/lib/relay/bundle";
import { requireLinked } from "../_domain/caregiver";

/**
 * GET /api/bundle?since=<version> — the signed-in patient pulls their plan exercises and the
 * current safety envelope for each, as a delta since the version they already hold (K4). The
 * phone uses the returned limits as the source of truth for a session. A CAREGIVER passes
 * ?patientId= of a patient they are actively linked to and gets that patient's bundle.
 */
export async function GET(request: Request) {
  try {
    const actor = await requireRole(Role.PATIENT, Role.CAREGIVER);
    const params = new URL(request.url).searchParams;
    const since = sinceSchema.parse(params.get("since"));
    // A caregiver exercising for a linked patient (their phone died / they have none) pulls THAT
    // patient's limits. 403 without an active, consented link. A patient ignores patientId.
    let patient: Profile = actor;
    if (actor.role === Role.CAREGIVER) {
      const id = z.uuid().parse(params.get("patientId"));
      const p = await requireLinked(prisma, actor, id);
      patient = { ...actor, id: p.id, displayName: p.displayName };
    }
    const bundle = await buildBundle(prisma, patient, since);
    return json(bundle, 200);
  } catch (err) {
    return jsonError(err);
  }
}
