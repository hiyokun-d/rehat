import { Role } from "@/generated/prisma/enums";
import { requireRole } from "@/lib/auth/guard";
import { json, jsonError } from "@/lib/auth/http";
import { prisma } from "@/lib/prisma";
import {
  listOwnSessions,
  ownSessionsQuerySchema,
  queryObject,
} from "../../sessions/history";

/**
 * GET /api/me/sessions?page=1&limit=20
 * The signed-in patient's own sessions (all devices), newest first. Patients only; the
 * therapist keeps using GET /api/sessions for their patients.
 */
export async function GET(request: Request) {
  try {
    const patient = await requireRole(Role.PATIENT);
    const query = ownSessionsQuerySchema.parse(queryObject(request));
    return json(await listOwnSessions(prisma, patient, query));
  } catch (err) {
    return jsonError(err);
  }
}
