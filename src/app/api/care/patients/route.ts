import { Role } from "@/generated/prisma/enums";
import { requireRole } from "@/lib/auth/guard";
import { json, jsonError } from "@/lib/auth/http";
import { prisma } from "@/lib/prisma";
import { myLinks } from "../../_domain/caregiver";

/** GET /api/care/patients: the caregiver's links (active = data visible, pending = waiting). */
export async function GET() {
  try {
    const caregiver = await requireRole(Role.CAREGIVER);
    return json({ links: await myLinks(prisma, caregiver) });
  } catch (err) {
    return jsonError(err);
  }
}
