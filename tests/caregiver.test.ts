// Caregiver dashboard domain: the relationship check (AGENTS.md must-pass test:
// caregiver A requesting patient B -> 403) and what a pending link may reveal.
import { describe, expect, test } from "bun:test";
import {
  caregiverReport,
  myLinks,
  myPatients,
  requestLimitCheck,
  requireLinked,
} from "../src/app/api/_domain/caregiver";
import type { Profile } from "../src/generated/prisma/client";
import type { HttpError } from "../src/lib/auth/http";

type Db = Parameters<typeof requireLinked>[0];
type LinkWhere = {
  caregiverId: string;
  patientId?: string;
  status: string | { in: string[] };
  consentAt?: { not: null };
};

const cgA = { id: "cA", role: "CAREGIVER" } as Profile;
const cgB = { id: "cB", role: "CAREGIVER" } as Profile;
const nurse = { id: "t1", role: "THERAPIST" } as Profile;
const patientA = { id: "pA", role: "PATIENT", displayName: "Pak A" } as Profile;

/** cA <-> pA is ACTIVE + consented. cB <-> pB is only PENDING (code entered, no consent). */
const links = [
  {
    id: "l1",
    caregiverId: "cA",
    patientId: "pA",
    status: "ACTIVE",
    consentAt: new Date(0),
    acceptedAt: new Date(0),
    patient: { id: "pA", displayName: "Pak A" },
  },
  {
    id: "l2",
    caregiverId: "cB",
    patientId: "pB",
    status: "PENDING",
    consentAt: null,
    acceptedAt: new Date(0),
    patient: { id: "pB", displayName: "Bu B" },
  },
];

function matches(l: (typeof links)[number], w: LinkWhere) {
  if (l.caregiverId !== w.caregiverId) return false;
  if (w.patientId && l.patientId !== w.patientId) return false;
  if (typeof w.status === "string" && l.status !== w.status) return false;
  if (typeof w.status === "object" && !w.status.in.includes(l.status))
    return false;
  if (w.consentAt && l.consentAt === null) return false;
  return true;
}

function fakeDb() {
  const reads: string[] = [];
  const db = {
    reads,
    careLink: {
      findFirst: async ({ where }: { where: LinkWhere }) =>
        links.find((l) => matches(l, where)) ?? null,
      findMany: async ({ where }: { where: LinkWhere }) =>
        links.filter((l) => matches(l, where)),
    },
    program: {
      findFirst: async () => {
        reads.push("program");
        return null;
      },
    },
    rehabSession: {
      findMany: async () => {
        reads.push("sessions");
        return [];
      },
      groupBy: async ({
        where,
      }: {
        where: { patientId: { in: string[] } };
      }) => {
        reads.push(`last:${where.patientId.in.join(",")}`);
        return [];
      },
    },
    profile: {
      findUnique: async () => {
        reads.push("profile");
        return { therapistId: "t1" };
      },
    },
    auditLog: {
      create: async () => {
        reads.push("audit");
        return { id: "a1", createdAt: new Date(0) };
      },
    },
    alert: {
      findMany: async () => {
        reads.push("alerts");
        return [];
      },
      groupBy: async () => [],
    },
  };
  return db as unknown as Db & { reads: string[] };
}

const status = async (p: Promise<unknown>) => {
  try {
    await p;
    return 200;
  } catch (e) {
    return (e as HttpError).status;
  }
};

describe("caregiver relationship check", () => {
  test("caregiver A requesting patient B -> 403, and no patient data is read", async () => {
    const db = fakeDb();
    expect(await status(caregiverReport(db, cgA, "pB"))).toBe(403);
    expect(db.reads).toEqual([]);
  });

  test("a PENDING link (no consent yet) gives no access", async () => {
    expect(await status(caregiverReport(fakeDb(), cgB, "pB"))).toBe(403);
  });

  test("an active, consented link can read its own patient", async () => {
    const db = fakeDb();
    const r = await caregiverReport(db, cgA, "pA");
    expect(r.patient.id).toBe("pA");
    expect(db.reads.sort()).toEqual(["alerts", "program", "sessions"]);
  });

  test("a patient reads only their own report", async () => {
    const r = await caregiverReport(fakeDb(), patientA, "pA");
    expect(r.patient.id).toBe("pA");
    expect(await status(caregiverReport(fakeDb(), patientA, "pB"))).toBe(403);
  });

  test("non-caregiver roles are refused", async () => {
    expect(await status(requireLinked(fakeDb(), nurse, "pA"))).toBe(403);
    expect(await status(myLinks(fakeDb(), nurse))).toBe(403);
  });

  test("a pending link does not reveal the patient's name", async () => {
    const [l] = await myLinks(fakeDb(), cgB);
    expect(l.active).toBe(false);
    expect(l.patient).toBeNull();
    const [a] = await myLinks(fakeDb(), cgA);
    expect(a.active).toBe(true);
    expect(a.patient?.displayName).toBe("Pak A");
  });

  test("patient list summarises only patients the caller may see", async () => {
    const db = fakeDb();
    const a = await myPatients(db, cgA);
    expect(a.map((l) => l.patient?.id)).toEqual(["pA"]);
    expect(a[0].summary).not.toBeNull();
    expect(db.reads).toContain("last:pA");

    const dbB = fakeDb();
    const b = await myPatients(dbB, cgB);
    expect(b[0].summary).toBeNull();
    expect(dbB.reads.join()).not.toContain("pB");

    const self = await myPatients(fakeDb(), patientA);
    expect(self.map((l) => l.patient?.id)).toEqual(["pA"]);
  });
});

describe("limit-check request (caregiver asks the therapist, app never sets a number)", () => {
  test("caregiver A asking about patient B -> 403, nothing audited or pushed", async () => {
    const db = fakeDb();
    const pushed: string[] = [];
    const run = requestLimitCheck(db, cgA, "pB", async (to) => pushed.push(to));
    expect(await status(run)).toBe(403);
    expect(db.reads).toEqual([]);
    expect(pushed).toEqual([]);
  });

  test("a linked caregiver's request is audited and sent to the patient's therapist", async () => {
    const db = fakeDb();
    const pushed: { to: string; p: Record<string, unknown> }[] = [];
    const r = await requestLimitCheck(db, cgA, "pA", async (to, p) =>
      pushed.push({ to, p }),
    );
    expect(r.requestId).toBe("a1");
    expect(db.reads).toEqual(["profile", "audit"]);
    expect(pushed[0]?.to).toBe("t1");
    expect(pushed[0]?.p.by).toBe("CAREGIVER");
    // Facts only: no suggested angle / speed in what the therapist receives.
    expect(Object.keys(pushed[0]?.p ?? {}).sort()).toEqual(
      ["at", "by", "displayName", "patientId", "requestId"].sort(),
    );
  });

  test("a nurse cannot use it", async () => {
    expect(
      await status(requestLimitCheck(fakeDb(), nurse, "pA", async () => 0)),
    ).toBe(403);
  });
});
