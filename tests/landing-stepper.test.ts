import { describe, expect, test } from "bun:test";
import {
  createStepper,
  stepNext,
  stepReplay,
  stepSelect,
  stepSyncMotion,
} from "../src/lib/landing/stepper";

describe("landing stepper", () => {
  test("auto-plays forward and stops at final step when loop is false", () => {
    let s = createStepper(3);
    expect(s).toEqual({ index: 0, count: 3, playing: true, loop: false });

    s = stepNext(s);
    expect(s.index).toBe(1);
    expect(s.playing).toBe(true);

    s = stepNext(s);
    expect(s.index).toBe(2);
    expect(s.playing).toBe(true);

    s = stepNext(s);
    expect(s.index).toBe(2);
    expect(s.playing).toBe(false);
  });

  test("wraps around when loop is true", () => {
    let s = createStepper(3, { loop: true });
    s = stepNext(s);
    s = stepNext(s);
    expect(s.index).toBe(2);
    s = stepNext(s);
    expect(s.index).toBe(0);
    expect(s.playing).toBe(true);
  });

  test("manual select clamps index and pauses auto-play", () => {
    const start = createStepper(3, { loop: true });
    const picked = stepSelect(start, 99);
    expect(picked.index).toBe(2);
    expect(picked.playing).toBe(false);

    const low = stepSelect(picked, -5);
    expect(low.index).toBe(0);
    expect(stepNext(low)).toEqual(low);
  });

  test("respects prefers-reduced-motion on create, replay, and sync", () => {
    const reduced = createStepper(3, { reducedMotion: true });
    expect(reduced.playing).toBe(false);
    expect(stepNext(reduced)).toEqual(reduced);

    const replayedStatic = stepReplay(stepSelect(reduced, 2), {
      reducedMotion: true,
    });
    expect(replayedStatic.index).toBe(0);
    expect(replayedStatic.playing).toBe(false);

    const active = createStepper(3);
    expect(stepSyncMotion(active, true).playing).toBe(false);
    expect(stepReplay(stepSelect(active, 2)).playing).toBe(true);
  });
});
