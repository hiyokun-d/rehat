import { describe, expect, test } from "bun:test";
import { phoneCondition, STALE_MS, worst } from "../src/lib/live/condition";
import type { PhoneState } from "../src/lib/rehab/messages";

const base = (p: Partial<PhoneState> = {}): PhoneState =>
  ({
    phase: "running",
    angleDeg: 40,
    tiltDeg: 40,
    velDegS: 30,
    reps: 3,
    maxAngleDeg: 50,
    gyroSign: 1,
    calibrationProgress: 1,
    sensor: "ok",
    rate: { hz: 50, dtMedianMs: 20, dtMaxMs: 30 },
    reportedIntervalMs: 20,
    source: "phone",
    config: { envelope: { maxAngleDeg: 100, maxVelDegPerS: 120 } },
    latest: null,
    extras: { battery: { level: 0.8, charging: false } },
    lostPackets: null,
    ...p,
  }) as unknown as PhoneState;

const at = (
  state: PhoneState | null,
  o: Partial<{
    receivedAt: number;
    lastBreachAt: number | null;
    hasPlacement: boolean;
  }> = {},
  now = 10_000,
) =>
  phoneCondition(
    { state, receivedAt: 10_000, lastBreachAt: null, hasPlacement: true, ...o },
    now,
  );

describe("phone condition", () => {
  test("every primary state", () => {
    expect(at(null).primary.code).toBe("waiting");
    expect(at(base()).primary.code).toBe("running");
    expect(at(base({ angleDeg: 90 })).primary.code).toBe("near-limit");
    expect(at(base({ velDegS: 110 })).primary.code).toBe("near-limit");
    expect(at(base({ angleDeg: 101 })).primary.code).toBe("breach");
    expect(at(base(), { lastBreachAt: 9_000 }).primary.code).toBe("breach");
    expect(at(base(), { lastBreachAt: 1_000 }).primary.code).toBe("running");
    expect(at(base({ phase: "paused" })).primary.code).toBe("paused");
    expect(at(base({ phase: "calibrating" })).primary.code).toBe("calibrating");
    expect(at(base({ phase: "idle" })).primary.code).toBe("idle");
    expect(at(base({ sensor: "lost" })).primary.code).toBe("sensor-lost");
  });
  test("not monitored while running is the top danger", () => {
    const c = at(base(), { receivedAt: 10_000 - STALE_MS - 1 });
    expect(c.primary.code).toBe("lost-while-running");
    expect(c.primary.tone).toBe("danger");
    expect(at(base({ phase: "idle" }), { receivedAt: 0 }).primary.code).toBe(
      "offline",
    );
  });
  test("extras", () => {
    const c = at(
      base({
        rate: { hz: 25, dtMedianMs: 40, dtMaxMs: 80 },
        extras: {
          battery: { level: 0.1, charging: false },
        } as PhoneState["extras"],
        source: "replay",
      }),
      { hasPlacement: false },
    );
    expect(c.extras.map((e) => e.code as string).sort()).toEqual(
      ["battery-low", "no-placement", "replay", "slow-rate"].sort(),
    );
    expect(
      at(base({ rate: { hz: 30, dtMedianMs: 33, dtMaxMs: 45 } })).extras.some(
        (e) => e.code === "slow-rate",
      ),
    ).toBe(false);
  });
  test("worst of several phones", () => {
    const a = at(base()).primary;
    const b = at(base({ angleDeg: 120 })).primary;
    const c = at(base(), { receivedAt: 0 }).primary;
    expect(worst([a, b])?.code).toBe("breach");
    expect(worst([a, b, c])?.code).toBe("lost-while-running");
    expect(worst([])).toBeNull();
  });
});
