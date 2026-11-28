// Archiving a patient: ownership (BOLA), audit without note text, archived list filter.
import { describe, expect, test } from "bun:test";
import {
  careStatusSchema,
  listArchivedPatients,
  setCareStatus,
} from "../src/app/api/_domain/care";
import type { Profile } from "../src/generated/prisma/client";
import type { HttpError } from "../src/lib/auth/http";

type Db = Parameters<typeof setCareStatus>[0];
const nurseA = { id: "tA", role: "THERAPIST" } as Profile;
const nurseB = { id: "tB", role: "THERAPIST" } as Profile;

function fakeDb() {
  const audit: { metadata: Record<string, unknown>; action: string }[] = [];
  const updates: Record<string, unknown>[] = [];
  let archivedWhere: Record<string, unknown> | null = null;
  const db = {
    audit,
    updates,
    archivedWhere: () => archivedWhere,
    $transaction: async (ops: Promise<unknown>[]) => Promise.all(ops),
    profile: {
      findFirst: async ({
        where,
      }: {
        where: { id: string; therapistId: string; role: string };
      }) =>
        where.id === "pA" &&
        where.therapistId === "tA" &&
        where.role === "PATIENT"
          ? { id: "pA", careStatus: "ACTIVE" }
          : null,
      update: async ({ data }: { data: Record<string, unknown> }) => {
        updates.push(data);
        return { id: "pA", ...data };
      },
      findMany: async ({ where }: { where: Record<string, unknown> }) => {
        archivedWhere = where;
        return [];
      },
    },
    auditLog: {
      create: async ({
        data,
      }: {
        data: { metadata: Record<string, unknown>; action: string };
      }) => {
        audit.push(data);
        return data;
      },
    },
  };
  return db;
}

describe("patient care status", () => {
  test("nurse B cannot archive nurse A's patient (404, nothing written)", async () => {
    const db = fakeDb();
    const err = await setCareStatus(db as unknown as Db, nurseB, "pA", {
      status: "STOPPED",
    }).catch((e: HttpError) => e);
    expect((err as HttpError).status).toBe(404);
    expect(db.updates.length).toBe(0);
    expect(db.audit.length).toBe(0);
  });

  test("nurse A can; the audit log has from/to but never the note text", async () => {
    const db = fakeDb();
    const r = await setCareStatus(db as unknown as Db, nurseA, "pA", {
      status: "TRANSFERRED",
      note: "dirujuk ke RS Contoh",
    });
    expect(r.careStatus).toBe("TRANSFERRED");
    expect(db.audit[0].action).toBe("patient.careStatus");
    expect(db.audit[0].metadata).toEqual({
      from: "ACTIVE",
      to: "TRANSFERRED",
      hasNote: true,
    });
    expect(JSON.stringify(db.audit)).not.toContain("RS Contoh");
  });

  test("schema accepts known statuses only and caps the note", () => {
    expect(careStatusSchema.safeParse({ status: "DECEASED" }).success).toBe(
      true,
    );
    expect(careStatusSchema.safeParse({ status: "DELETED" }).success).toBe(
      false,
    );
    expect(
      careStatusSchema.safeParse({ status: "ACTIVE", note: "x".repeat(301) })
        .success,
    ).toBe(false);
  });

  test("archived list is scoped to the caller and excludes ACTIVE", async () => {
    const db = fakeDb();
    await listArchivedPatients(db as unknown as Db, nurseA);
    expect(db.archivedWhere()).toMatchObject({
      therapistId: "tA",
      role: "PATIENT",
      careStatus: { not: "ACTIVE" },
    });
  });
});
