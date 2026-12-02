import { describe, expect, test } from "bun:test";
import { PhoneSource } from "../src/lib/sensor/phoneSource";
import type { Sample, SensorStatus } from "../src/lib/sensor/types";

describe("PhoneSource devicemotion handling", () => {
  test("accepts accelerometer-only events when rotationRate is null and ignores null accel", async () => {
    const prevWindow = (globalThis as { window?: unknown }).window;
    const listeners = new Map<string, (e: unknown) => void>();
    (globalThis as { window: unknown }).window = {
      addEventListener: (type: string, cb: (e: unknown) => void) =>
        listeners.set(type, cb),
      removeEventListener: (type: string) => listeners.delete(type),
    };

    try {
      const src = new PhoneSource();
      const samples: Sample[] = [];
      const statuses: SensorStatus[] = [];
      src.onSample((s) => samples.push(s));
      src.onStatus((st) => statuses.push(st));

      await src.start();
      const emitMotion = listeners.get("devicemotion");
      expect(typeof emitMotion).toBe("function");

      // Desktop event with null acceleration must be ignored.
      emitMotion?.({
        accelerationIncludingGravity: { x: null, y: null, z: null },
        rotationRate: null,
        interval: 16,
        timeStamp: 100,
      });
      expect(samples).toHaveLength(0);

      // Gyro-less phone: valid accel with null rotationRate still becomes "ok".
      emitMotion?.({
        accelerationIncludingGravity: { x: 0.2, y: 9.8, z: 0.1 },
        rotationRate: null,
        acceleration: null,
        interval: 20,
        timeStamp: 120,
      });
      expect(statuses).toEqual(["ok"]);
      expect(samples).toHaveLength(1);
      expect(samples[0]).toEqual({
        t: 120,
        ax: 0.2,
        ay: 9.8,
        az: 0.1,
        gx: 0,
        gy: 0,
        gz: 0,
      });

      src.stop();
    } finally {
      if (prevWindow === undefined)
        delete (globalThis as { window?: unknown }).window;
      else (globalThis as { window: unknown }).window = prevWindow;
    }
  });
});
