import { Role } from "@/generated/prisma/enums";
import { requireRole } from "@/lib/auth/guard";
import { json, jsonError } from "@/lib/auth/http";
import { prisma } from "@/lib/prisma";
import { listArchivedPatients } from "../../_domain/care";

/** GET /api/patients/archived — the caller's patients that left the programme. */
export async function GET() {
  try {
    const therapist = await requireRole(Role.THERAPIST);
    return json(await listArchivedPatients(prisma, therapist));
  } catch (err) {
    return jsonError(err);
  }
}
