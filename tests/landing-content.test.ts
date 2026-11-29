import { describe, expect, test } from "bun:test";
import {
  BOTTOM_CTA,
  EXAMPLE_BADGE_TEXT,
  EXERCISE_SHOWCASE,
  FAQ_ITEMS,
  FOOTER_COPY,
  HEADER_CTA,
  HEADER_NAV,
  HERO_COPY,
  HERO_EXAMPLE_ENVELOPE,
  HERO_STEPS,
  ILLUSTRATIVE_PATIENT_CARD,
  LIFECYCLE_STAGES,
  ROLES,
  SENSOR_FACTS,
  TRANSPARENCY_PRINCIPLES,
  WALKTHROUGH_STEPS,
  WORKFLOW_STAGES,
} from "../src/lib/landing/content";

const EMOJI_RE = /\p{Extended_Pictographic}/u;

describe("landing content invariants (AGENTS.md & docs/LANDING-PAGE.md)", () => {
  test("never links to /lab and includes /dashboard and /phone", () => {
    const hrefs = [
      HEADER_CTA.href,
      ...HEADER_NAV.map((n) => n.href),
      HERO_COPY.primaryCta.href,
      HERO_COPY.secondaryCta.href,
      ...ROLES.map((r) => r.href),
      ...WORKFLOW_STAGES.map((w) => w.route),
      BOTTOM_CTA.primary.href,
      BOTTOM_CTA.secondary.href,
    ];
    expect(hrefs.some((h) => h.includes("/lab"))).toBe(false);
    expect(hrefs).toContain("/dashboard");
    expect(hrefs).toContain("/phone");
  });

  test("contains exactly 2 roles (Therapist & Patient) and 2 phone exercises", () => {
    expect(ROLES.map((r) => r.id)).toEqual(["therapist", "patient"]);
    expect(EXERCISE_SHOWCASE.map((e) => e.id)).toEqual([
      "shoulder-flexion",
      "elbow-flexion",
    ]);
    expect(HERO_STEPS).toHaveLength(3);
    expect(WALKTHROUGH_STEPS).toHaveLength(3);
    expect(LIFECYCLE_STAGES).toHaveLength(4);
    expect(FAQ_ITEMS).toHaveLength(5);
  });

  test("every numeric example is explicitly marked illustrative", () => {
    expect(HERO_EXAMPLE_ENVELOPE.illustrative).toBe(true);
    expect(HERO_EXAMPLE_ENVELOPE.badge).toBe(EXAMPLE_BADGE_TEXT);
    expect(ILLUSTRATIVE_PATIENT_CARD.illustrative).toBe(true);
    expect(ILLUSTRATIVE_PATIENT_CARD.badge).toBe(EXAMPLE_BADGE_TEXT);
    for (const ex of EXERCISE_SHOWCASE) {
      expect(ex.illustrative).toBe(true);
    }
  });

  test("contains zero emojis across all copy (AGENTS.md / PROTOTYPE_PROMPT rule)", () => {
    const blob = JSON.stringify({
      HEADER_NAV,
      HEADER_CTA,
      HERO_COPY,
      HERO_STEPS,
      HERO_EXAMPLE_ENVELOPE,
      EXERCISE_SHOWCASE,
      SENSOR_FACTS,
      ROLES,
      WALKTHROUGH_STEPS,
      WORKFLOW_STAGES,
      TRANSPARENCY_PRINCIPLES,
      ILLUSTRATIVE_PATIENT_CARD,
      LIFECYCLE_STAGES,
      FAQ_ITEMS,
      BOTTOM_CTA,
      FOOTER_COPY,
    });
    expect(EMOJI_RE.test(blob)).toBe(false);
  });
});
