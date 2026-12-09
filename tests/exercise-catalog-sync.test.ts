import { describe, expect, test } from "bun:test";
import { SEGMENTS, type Segment } from "../src/lib/live/placement";
import { exercisePlacement } from "../src/lib/live/preview";
import {
  EXERCISE_CATALOG,
  EXERCISES,
  exerciseSegment,
  exerciseSideLabel,
  segmentExercise,
} from "../src/lib/rehab/defaults";
import { presetsFor } from "../src/lib/rehab/presets";

describe("exercise catalog and phone placement sync", () => {
  test("every phone segment has a matching catalog exercise and reverse mapping", () => {
    const segments = Object.keys(SEGMENTS) as Segment[];
    expect(EXERCISE_CATALOG).toHaveLength(segments.length);

    for (const seg of segments) {
      const slug = segmentExercise(seg);
      expect(slug in EXERCISES).toBe(true);
      expect(EXERCISES[slug].name).toBe(SEGMENTS[seg].label);
      expect(exerciseSegment(slug)).toBe(seg);
      expect(exercisePlacement(slug)?.segment).toBe(seg);
    }
  });

  test("only the two validated MVP exercises carry angle reference presets", () => {
    for (const item of EXERCISE_CATALOG) {
      const presets = presetsFor(item.slug);
      if (item.experimental) expect(presets).toHaveLength(0);
    }
  });

  test("exerciseSideLabel appends Kiri/Kanan for limbs and keeps axial plain", () => {
    expect(
      exerciseSideLabel(
        { slug: "shoulder-flexion", name: "Upper arm" },
        "LEFT",
      ),
    ).toBe("Upper arm · Kiri");
    expect(
      exerciseSideLabel({ slug: "elbow-flexion", name: "Forearm" }, "RIGHT"),
    ).toBe("Forearm · Kanan");
    expect(
      exerciseSideLabel({ slug: "head-tilt", name: "Kepala" }, "RIGHT"),
    ).toBe("Kepala");
  });
});
