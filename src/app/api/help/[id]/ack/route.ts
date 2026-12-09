import { z } from "zod";
import { Role } from "@/generated/prisma/enums";
import { requireRole } from "@/lib/auth/guard";
import { json, jsonError } from "@/lib/auth/http";
import { patientTopic } from "@/lib/live/protocol";
import { serverBroadcast, staffTopic } from "@/lib/live/serverBroadcast";
import { prisma } from "@/lib/prisma";
import { ackHelp, ackHelpSchema } from "../../../_domain/care";

type Ctx = { params: Promise<{ id: string }> };

/** Nurse closes a help request of one of their own patients. */
export async function POST(request: Request, ctx: Ctx) {
  try {
    const therapist = await requireRole(Role.THERAPIST);
    const id = z.uuid().parse((await ctx.params).id);
    const raw = await request.json().catch(() => ({}));
    const body = ackHelpSchema.parse(raw ?? {});
    return json(
      await ackHelp(
        prisma,
        therapist,
        id,
        body,
        (patientId, staffId, payload) =>
          Promise.all([
            serverBroadcast(patientTopic(patientId), {
              type: "help-acked",
              payload,
            }),
            serverBroadcast(staffTopic(staffId), {
              type: "help-acked",
              payload,
            }),
          ]),
      ),
    );
  } catch (err) {
    return jsonError(err);
  }
}
