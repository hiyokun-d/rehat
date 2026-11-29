import { describe, expect, test } from "bun:test";
import { createField, readingAt, stepField } from "../src/lib/landing/mems";
import {
  frameAt,
  minJerk,
  phoneReadingFor,
  runPipeline,
  synthesize,
} from "../src/lib/landing/sim";
import { angleBetweenDeg } from "../src/lib/rehab/angle";
import { EXAMPLE_ENVELOPE } from "../src/lib/rehab/defaults";

describe("landing demo simulation (real pipeline over synthetic data)", () => {
  const synth = synthesize();
  const run = runPipeline(synth);

  test("minimum-jerk profile: endpoints, symmetry, peak speed 1.875", () => {
    expect(minJerk(0).s).toBe(0);
    expect(minJerk(1).s).toBeCloseTo(1, 10);
    expect(minJerk(0.5).s).toBeCloseTo(0.5, 10);
    expect(minJerk(0.5).ds).toBeCloseTo(1.875, 10);
  });

  test("the script produces each event the film narrates", () => {
    const kinds = run.events.map((e) => e.kind);
    expect(kinds[0]).toBe("calibrated");
    expect(run.summary.angleBreaches).toBe(1);
    expect(run.summary.velocityBreaches).toBe(1);
    expect(run.summary.lost).toBe(1);
    expect(kinds.at(-1)).toBe("done");
  });

  test("not monitored = paused: the frame after the gap is never 'running'", () => {
    const lost = run.events.find((e) => e.kind === "lost");
    expect(lost).toBeDefined();
    expect(frameAt(run, (lost?.t ?? 0) + 50).phase).toBe("lost");
  });

  test("measured angle tracks the scripted angle within a few degrees", () => {
    const running = run.frames.filter(
      (f) => f.phase === "running" && f.angle !== null,
    );
    const worst = Math.max(
      ...running.map((f) => Math.abs((f.angle ?? 0) - f.truth)),
    );
    expect(worst).toBeLessThan(6);
  });

  test("looser limits give fewer events; the movement is unchanged", () => {
    const loose = runPipeline(synth, {
      ...EXAMPLE_ENVELOPE,
      maxAngleDeg: 130,
      maxVelDegPerS: 400,
    });
    expect(loose.summary.breaches).toBe(0);
    expect(loose.frames.length).toBeGreaterThan(0);
  });

  test("both strap poses give the same θ from gravity, with different axis values", () => {
    for (const ex of ["shoulder-flexion", "elbow-flexion"] as const) {
      const a = phoneReadingFor(ex, 0, 0);
      const b = phoneReadingFor(ex, 70, 0);
      const ang = angleBetweenDeg(
        { x: a.ax, y: a.ay, z: a.az },
        { x: b.ax, y: b.ay, z: b.az },
      );
      expect(ang).toBeCloseTo(70, 6);
    }
    expect(phoneReadingFor("shoulder-flexion", 0, 0).ay).toBeCloseTo(9.81, 6);
    expect(phoneReadingFor("elbow-flexion", 0, 0).ax).toBeCloseTo(-9.81, 6);
  });
});

describe("MEMS background field (2nd-order proof mass)", () => {
  test("at rest the reading is gravity straight up", () => {
    const f = createField(100, 100, 50);
    const r = readingAt(f, 0, 0);
    expect(r.fx).toBeCloseTo(0, 10);
    expect(r.fy).toBeCloseTo(-9.81, 10);
  });

  test("a constant input settles to a reading equal to it (static sensitivity 1/ω0²)", () => {
    const f = createField(10, 10, 50);
    const inp = {
      ax: 3,
      ay: 0,
      px: -1e6,
      py: -1e6,
      pax: 0,
      pay: 0,
      radius: 100,
    };
    for (let i = 0; i < 600; i++) stepField(f, inp, 1 / 60);
    expect(readingAt(f, 0, 0).fx).toBeCloseTo(3, 2);
  });

  test("ζ = 1/√2 overshoots only a few percent (no long ringing)", () => {
    const f = createField(10, 10, 50);
    const inp = {
      ax: 1,
      ay: 0,
      px: -1e6,
      py: -1e6,
      pax: 0,
      pay: 0,
      radius: 100,
    };
    let peak = 0;
    for (let i = 0; i < 600; i++) {
      stepField(f, inp, 1 / 60);
      peak = Math.max(peak, readingAt(f, 0, 0).fx);
    }
    expect(peak).toBeGreaterThan(1);
    expect(peak).toBeLessThan(1.07); // theory: e^(−π) ≈ 4.3%
  });
});
