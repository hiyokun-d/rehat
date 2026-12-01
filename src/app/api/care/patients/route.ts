import { Role } from "@/generated/prisma/enums";
import { requireRole } from "@/lib/auth/guard";
import { json, jsonError } from "@/lib/auth/http";
import { prisma } from "@/lib/prisma";
import { myPatients } from "../../_domain/caregiver";

/**
 * GET /api/care/patients: the patient list for /care. A caregiver gets their links (active = data
 * visible with a 7-day summary, pending = waiting for consent, no data); a patient gets themself.
 */
export async function GET() {
  try {
    const actor = await requireRole(Role.CAREGIVER, Role.PATIENT);
    return json({ links: await myPatients(prisma, actor) });
  } catch (err) {
    return jsonError(err);
  }
}
