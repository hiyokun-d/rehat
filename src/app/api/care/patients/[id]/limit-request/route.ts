import { Role } from "@/generated/prisma/enums";
import { requireRole } from "@/lib/auth/guard";
import { json, jsonError } from "@/lib/auth/http";
import { allowAttempt } from "@/lib/auth/rateLimit";
import { serverBroadcast, staffTopic } from "@/lib/live/serverBroadcast";
import { prisma } from "@/lib/prisma";
import {
  patientIdSchema,
  requestLimitCheck,
} from "../../../../_domain/caregiver";

type Ctx = { params: Promise<{ id: string }> };

/**
 * POST /api/care/patients/:id/limit-request: "Minta terapis cek batas". Tells the therapist that
 * someone at home is waiting for limits. Linked caregiver or the patient only (else 403).
 */
export async function POST(_request: Request, ctx: Ctx) {
  try {
    const actor = await requireRole(Role.CAREGIVER, Role.PATIENT);
    const id = patientIdSchema.parse((await ctx.params).id);
    if (!allowAttempt(`limits:${actor.id}:${id}`, 5))
      return json({ error: "Udah terkirim. Tunggu terapis ya." }, 429);
    return json(
      await requestLimitCheck(prisma, actor, id, (staffId, payload) =>
        serverBroadcast(staffTopic(staffId), {
          type: "limits-request",
          payload,
        }),
      ),
      201,
    );
  } catch (err) {
    return jsonError(err);
  }
}
