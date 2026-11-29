import { describe, expect, test } from "bun:test";
import * as content from "../src/lib/landing/content";
import { EXAMPLE_ENVELOPE } from "../src/lib/rehab/defaults";

const EMOJI_RE = /\p{Extended_Pictographic}/u;
const blob = JSON.stringify(content);

describe("landing content invariants (AGENTS.md hard rules)", () => {
  test("never links to /lab; links to /dashboard and /phone", () => {
    const hrefs = [
      ...content.HEADER_NAV.map((n) => n.href),
      content.CTA.dashboard.href,
      content.CTA.phone.href,
      ...content.ROLES.map((r) => r.href),
    ];
    expect(hrefs.some((h) => h.includes("/lab"))).toBe(false);
    expect(hrefs).toContain("/dashboard");
    expect(hrefs).toContain("/phone");
  });

  test("no emoji anywhere in the copy", () => {
    expect(EMOJI_RE.test(blob)).toBe(false);
  });

  test("demo limits are the shared EXAMPLE values and flagged illustrative", () => {
    expect(content.DEMO_ENVELOPE.illustrative).toBe(true);
    expect(content.DEMO_ENVELOPE.badge).toBe(content.EXAMPLE_BADGE_TEXT);
    expect(content.DEMO_ENVELOPE.maxAngleDeg).toBe(
      EXAMPLE_ENVELOPE.maxAngleDeg,
    );
  });

  test("no recovery-score or diagnosis claims", () => {
    const lower = blob.toLowerCase();
    expect(lower).not.toMatch(/skor (pemulihan|kesembuhan) (anda|pasien)/);
    expect(lower).not.toContain("mendiagnosis stroke");
    // Every mention of a recovery score is a denial.
    for (const m of lower.matchAll(/skor (pemulihan|kesembuhan)/g)) {
      const before = lower.slice(Math.max(0, (m.index ?? 0) - 40), m.index);
      expect(before).toMatch(/tidak|bukan|tanpa/);
    }
  });

  test("only the two MVP phone exercises", () => {
    expect(content.EXERCISES.map((e) => e.id)).toEqual([
      "shoulder-flexion",
      "elbow-flexion",
    ]);
  });

  test("planned escalation steps are labelled as plans", () => {
    const l3 = content.ESCALATION.find((e) => e.level === "L3");
    const l4 = content.ESCALATION.find((e) => e.level === "L4");
    expect(l3?.status).toBe("Rencana pengembangan");
    expect(l4?.status).toBe("Rencana pengembangan");
  });

  test("validation metrics are not presented as measured", () => {
    for (const m of content.VALIDATION_METRICS)
      expect(m.status).toBe("Belum diukur");
  });

  test("pipeline edges only reference existing nodes", () => {
    const ids = new Set(content.PIPELINE_NODES.map((n) => n.id));
    for (const [a, b] of content.PIPELINE_EDGES) {
      expect(ids.has(a as never)).toBe(true);
      expect(ids.has(b as never)).toBe(true);
    }
  });
});
