import { Role } from "@/generated/prisma/enums";
import { requireRole } from "@/lib/auth/guard";
import { json, jsonError, parseBody } from "@/lib/auth/http";
import { prisma } from "@/lib/prisma";
import {
  activateEnvelope,
  activateEnvelopeSchema,
} from "../../_domain/programs";

/** POST /api/envelopes/activate — therapist activates an existing saved envelope version. */
export async function POST(request: Request) {
  try {
    const therapist = await requireRole(Role.THERAPIST);
    const input = await parseBody(request, activateEnvelopeSchema);
    return json(await activateEnvelope(prisma, therapist, input));
  } catch (err) {
    return jsonError(err);
  }
}
