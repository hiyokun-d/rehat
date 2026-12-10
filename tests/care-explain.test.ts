import { describe, expect, test } from "bun:test";
import {
  angleSentence,
  dayBuckets,
  exerciseInfo,
  zoneOf,
} from "../src/lib/care/explain";

describe("caregiver explain", () => {
  test("zones follow the therapist's limit, not a fixed number", () => {
    expect(zoneOf(5, 90)).toBe("rest");
    expect(zoneOf(50, 90)).toBe("ok");
    expect(zoneOf(80, 90)).toBe("near");
    expect(zoneOf(95, 90)).toBe("over");
    expect(zoneOf(95, 120)).toBe("ok");
    expect(zoneOf(null, 90)).toBe("none");
    expect(zoneOf(50, 0)).toBe("none");
  });

  test("over-limit wording credits the therapist's limit", () => {
    expect(angleSentence(100, 90)).toContain("batas 90° dari terapis");
  });

  test("dayBuckets: 7 days, today last, sessions land on their local day", () => {
    const now = new Date(2026, 11, 1, 15).getTime();
    const b = dayBuckets(
      [
        {
          status: "COMPLETED",
          startedAt: new Date(2026, 11, 1, 9),
          peakRatio: 0.8,
          breaches: 0,
        },
        {
          status: "CANNOT_DO",
          startedAt: new Date(2026, 10, 30, 9),
          peakRatio: null,
          breaches: 0,
        },
        {
          status: "COMPLETED",
          startedAt: new Date(2026, 11, 1, 10),
          peakRatio: 1.1,
          breaches: 2,
        },
        {
          status: "COMPLETED",
          startedAt: new Date(2026, 10, 1),
          peakRatio: 1,
          breaches: 0,
        },
      ],
      now,
    );
    expect(b).toHaveLength(7);
    expect(b[6]).toMatchObject({ done: 2, breaches: 2, peakRatio: 1.1 });
    expect(b[5]).toMatchObject({ cannot: 1, done: 0 });
    expect(
      b.slice(0, 5).every((d) => d.done + d.cannot + d.postponed === 0),
    ).toBe(true);
  });

  test("exerciseInfo includes Kiri/Kanan for non-axial segments and omits it for axial segments", () => {
    expect(exerciseInfo("shoulder-flexion", "Upper arm", "LEFT").title).toBe(
      "Upper arm · Kiri",
    );
    expect(exerciseInfo("elbow-flexion", "Forearm", "RIGHT").title).toBe(
      "Forearm · Kanan",
    );
    expect(exerciseInfo("head-tilt", "Head", "LEFT").title).toBe("Head");
    expect(exerciseInfo("shoulder-flexion", "Upper arm").title).toBe(
      "Upper arm",
    );
  });
});
