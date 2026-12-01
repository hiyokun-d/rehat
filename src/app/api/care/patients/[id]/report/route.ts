import { Role } from "@/generated/prisma/enums";
import { requireRole } from "@/lib/auth/guard";
import { json, jsonError } from "@/lib/auth/http";
import { prisma } from "@/lib/prisma";
import {
  caregiverReport,
  patientIdSchema,
} from "../../../../_domain/caregiver";

type Ctx = { params: Promise<{ id: string }> };

/**
 * GET /api/care/patients/:id/report: read-only report for a linked caregiver (last 14 days).
 * 403 unless the caller has an ACTIVE, consented CareLink to this patient, or IS the patient.
 */
export async function GET(_request: Request, ctx: Ctx) {
  try {
    const caregiver = await requireRole(Role.CAREGIVER, Role.PATIENT);
    const id = patientIdSchema.parse((await ctx.params).id);
    return json(await caregiverReport(prisma, caregiver, id));
  } catch (err) {
    return jsonError(err);
  }
}
