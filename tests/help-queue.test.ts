import { describe, expect, test } from "bun:test";
import {
  dismissHelpPing,
  enqueueHelpPing,
  type HelpPing,
  MAX_HELP_QUEUE,
} from "../src/app/dashboard/_lib/helpQueue";

const ping = (
  patientId: string,
  requestId = `req-${patientId}`,
  at = "2026-12-08T10:00:00Z",
): HelpPing => ({
  requestId,
  patientId,
  displayName: `Pasien ${patientId}`,
  at,
});

describe("helpQueue", () => {
  test("preserves FIFO order so patient #1 stays active when others arrive", () => {
    let q: HelpPing[] = [];
    q = enqueueHelpPing(q, ping("A"));
    q = enqueueHelpPing(q, ping("B"));
    q = enqueueHelpPing(q, ping("C"));
    expect(q.map((p) => p.patientId)).toEqual(["A", "B", "C"]);
  });

  test("deduplicates repeated taps from the same patient in place without jumping the line", () => {
    let q = enqueueHelpPing([], ping("A", "r1", "2026-12-08T10:00:00Z"));
    q = enqueueHelpPing(q, ping("B", "r2", "2026-12-08T10:00:10Z"));
    q = enqueueHelpPing(q, ping("B", "r3", "2026-12-08T10:00:25Z"));
    expect(q.map((p) => p.patientId)).toEqual(["A", "B"]);
    expect(q[1].requestId).toBe("r3");
    expect(q[1].at).toBe("2026-12-08T10:00:25Z");
  });

  test("dismissing patient #1 promotes patient #2 smoothly", () => {
    const q = [ping("A"), ping("B"), ping("C")];
    const next = dismissHelpPing(q, "A");
    expect(next.map((p) => p.patientId)).toEqual(["B", "C"]);
  });

  test("caps queue length at MAX_HELP_QUEUE under flood", () => {
    let q: HelpPing[] = [];
    for (let i = 0; i < MAX_HELP_QUEUE + 10; i++) {
      q = enqueueHelpPing(q, ping(`p${i}`));
    }
    expect(q.length).toBe(MAX_HELP_QUEUE);
  });
});
