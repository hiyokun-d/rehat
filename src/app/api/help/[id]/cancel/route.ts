import { z } from "zod";
import { Role } from "@/generated/prisma/enums";
import { requireRole } from "@/lib/auth/guard";
import { json, jsonError } from "@/lib/auth/http";
import { serverBroadcast, staffTopic } from "@/lib/live/serverBroadcast";
import { prisma } from "@/lib/prisma";
import { cancelHelp } from "../../../_domain/care";

type Ctx = { params: Promise<{ id: string }> };

/** Patient cancels a help request they just pressed (auto-logged as FALSE_ALARM). */
export async function POST(_request: Request, ctx: Ctx) {
  try {
    const patient = await requireRole(Role.PATIENT);
    const id = z.uuid().parse((await ctx.params).id);
    return json(
      await cancelHelp(prisma, patient, id, (staffId, payload) =>
        serverBroadcast(staffTopic(staffId), { type: "help-cancel", payload }),
      ),
    );
  } catch (err) {
    return jsonError(err);
  }
}
