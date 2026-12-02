// Reference starting points for the THERAPIST's limit editor (dashboard only). Each one is a
// published number with its source, not a Rehat recommendation for any patient:
//  - The therapist taps one, the slider moves, and nothing is saved until they press Save.
//  - Only the ANGLE is preset. We found no guideline or paper that gives a safe angular speed or
//    a breach-hold time for home exercise, so those stay whatever the therapist set (AGENTS.md:
//    never invent clinical thresholds).
//  - Caregivers and patients never see these (limits on /phone come only from the therapist).
// Research notes (1 Dec 2026), checked via web search; verify against the full texts before the
// pitch quotes them:
//  - Canadian Stroke Best Practices, shoulder pain section: do not move the arm passively past
//    90° flexion/abduction unless the scapula is upwardly rotated and the humerus laterally
//    rotated (strong recommendation, moderate-quality evidence). Passive-movement rule; the
//    therapist decides whether it fits an active exercise.
//  - AHA/ASA 2026 adult stroke rehab guideline (replaces 2016): overhead pulley exercises not
//    recommended for shoulder ROM / pain. No numeric angle given.
//  - Boone & Azen 1979 (JBJS Am, healthy MALE subjects), as tabulated in Norkin & White,
//    "Measurement of Joint Motion" (F.A. Davis): shoulder flexion 167°, elbow flexion 143°.
//    Healthy-adult ranges: a ceiling for comparison, never a target for a stroke patient.
//  - No WHO document gives joint-angle numbers (WHO Rehabilitation 2030 is about services).
import type { ExerciseId } from "./defaults";

export interface AnglePreset {
  id: string;
  label: string;
  maxAngleDeg: number;
  /** One line shown under the chip: what the number is and what it is NOT. */
  note: string;
  source: { name: string; url: string };
}

export const ANGLE_PRESETS: Partial<Record<ExerciseId, AnglePreset[]>> = {
  "shoulder-flexion": [
    {
      id: "csbp-90",
      label: "Jaga bahu",
      maxAngleDeg: 90,
      note: "Gerak pasif nggak lewat 90° kecuali skapula ikut rotasi ke atas. Aturan buat gerak pasif.",
      source: {
        name: "Canadian Stroke Best Practices, shoulder pain",
        url: "https://www.strokebestpractices.ca/recommendations/stroke-rehabilitation-delivery/2-shoulder-pain-and-complex-regional-pain-syndrome",
      },
    },
    {
      id: "norm-167",
      label: "Normal orang sehat",
      maxAngleDeg: 167,
      note: "Rata-rata pria sehat. Plafon pembanding, bukan target pasien stroke.",
      source: {
        name: "Boone & Azen 1979, via Norkin & White (F.A. Davis)",
        url: "https://fadavispt.mhmedical.com/content.aspx?bookid=2124&sectionid=158980269",
      },
    },
  ],
  "elbow-flexion": [
    {
      id: "norm-143",
      label: "Normal orang sehat",
      maxAngleDeg: 143,
      note: "Rata-rata pria sehat. Plafon pembanding, bukan target pasien stroke.",
      source: {
        name: "Boone & Azen 1979, via Norkin & White (F.A. Davis)",
        url: "https://fadavispt.mhmedical.com/content.aspx?bookid=2124&sectionid=158980269",
      },
    },
  ],
};

export const presetsFor = (slug: string): AnglePreset[] =>
  (ANGLE_PRESETS as Record<string, AnglePreset[]>)[slug] ?? [];
