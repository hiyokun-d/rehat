// Reference angle presets for the therapist editor: every number must carry a source, and only
// the angle is preset (no published speed / hold-time limits exist, AGENTS.md: never invent).
import { describe, expect, test } from "bun:test";
import { ANGLE_PRESETS } from "../src/lib/rehab/presets";

describe("therapist reference presets", () => {
  const all = Object.values(ANGLE_PRESETS).flat();
  test("every preset has a named source with an https link", () => {
    for (const p of all) {
      expect(p.source.name.length).toBeGreaterThan(5);
      expect(p.source.url.startsWith("https://")).toBe(true);
    }
  });
  test("presets only set an angle, inside the editor's slider range", () => {
    for (const p of all) {
      expect(Object.keys(p).sort()).toEqual(
        ["id", "label", "maxAngleDeg", "note", "source"].sort(),
      );
      expect(p.maxAngleDeg).toBeGreaterThanOrEqual(10);
      expect(p.maxAngleDeg).toBeLessThanOrEqual(180);
    }
  });
});
