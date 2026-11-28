import { describe, expect, test } from "bun:test";
import { drawAngle, previewTiltDeg } from "../src/lib/live/preview";

const s = (ax: number, ay: number, az: number) => ({
  t: 0,
  ax,
  ay,
  az,
  gx: 0,
  gy: 0,
  gz: 0,
});

describe("figure preview tilt (drawing only)", () => {
  test("hanging lengthwise ~0°, horizontal ~90°, upside down ~0°", () => {
    expect(previewTiltDeg(s(0, -9.81, 0))).toBeCloseTo(0, 3);
    expect(previewTiltDeg(s(0, 0, 9.81))).toBeCloseTo(90, 3);
    expect(previewTiltDeg(s(0, 9.81, 0))).toBeCloseTo(0, 3);
    expect(previewTiltDeg(s(0, -6.94, 6.94))).toBeCloseTo(45, 1);
  });
  test("no reading or free fall gives null", () => {
    expect(previewTiltDeg(null)).toBeNull();
    expect(previewTiltDeg(s(0, 0.5, 0.5))).toBeNull();
  });
  test("measured angle wins while exercising", () => {
    expect(
      drawAngle({ phase: "running", angleDeg: 33, latest: s(0, 0, 9.81) }),
    ).toEqual({ deg: 33, preview: false });
    expect(
      drawAngle({ phase: "idle", angleDeg: 0, latest: s(0, 0, 9.81) }).preview,
    ).toBe(true);
  });
});
