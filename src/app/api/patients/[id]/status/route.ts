import { z } from "zod";
import { Role } from "@/generated/prisma/enums";
import { requireRole } from "@/lib/auth/guard";
import { json, jsonError, parseBody } from "@/lib/auth/http";
import { prisma } from "@/lib/prisma";
import { careStatusSchema, setCareStatus } from "../../../_domain/care";

type Ctx = { params: Promise<{ id: string }> };

/** PUT /api/patients/:id/status — archive (or restore) one of the caller's patients. */
export async function PUT(request: Request, ctx: Ctx) {
  try {
    const therapist = await requireRole(Role.THERAPIST);
    const id = z.uuid().parse((await ctx.params).id);
    const input = await parseBody(request, careStatusSchema);
    return json(await setCareStatus(prisma, therapist, id, input));
  } catch (err) {
    return jsonError(err);
  }
}
