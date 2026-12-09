// A tiny body figure (head, arms, legs) with one segment lit, for "where is the phone / pod
// strapped". Used in the placement picker (preview) and in the island, where the R mark briefly
// turns into this figure after a pick.
//
// Seen from BEHIND (like looking at yourself in the same direction), so the person's right side
// is drawn on the right. Less confusing for patients than the clinical front view.
// Lines use currentColor at low opacity; the lit segment uses the brand teal, so it works on the
// light card, the dark card and the always-dark island.

import { cn } from "@/lib/cn";
import type { Placement, Segment } from "@/lib/live/placement";

const TEAL = "#2fb39a";

// One side's limbs, drawn for the right side (x > 30); the left side mirrors x around 30.
const LIMB: Record<Exclude<Segment, "head">, string> = {
  "upper-arm": "M40 25 L45 41",
  forearm: "M45 41 L48 56",
  hand: "M48 56 L49.5 62",
  thigh: "M35 51 L37 71",
  shank: "M37 71 L38 88",
};
const FOOT = "M38 88 L43 91";
const mirror = (d: string) =>
  d.replace(
    /M(\d+(?:\.\d+)?) (\d+(?:\.\d+)?) L(\d+(?:\.\d+)?) (\d+(?:\.\d+)?)/,
    (_, a, b, c, e) => `M${60 - Number(a)} ${b} L${60 - Number(c)} ${e}`,
  );
const TRUNK = "M30 21 L30 51 M20 25 L40 25 M24 51 L36 51";

export function BodyGlyph({
  value,
  size = 32,
  className,
}: {
  value: Placement | null;
  size?: number;
  className?: string;
}) {
  const lit = (seg: Segment, side: "L" | "R" | "C") =>
    value?.segment === seg && (side === "C" || value.side === side);
  // Dim parts share ONE group opacity, so overlapping round caps at the joints do not stack
  // into brighter dots. The lit part is drawn on top at full strength.
  const dim: { d: string; key: string }[] = [];
  const on: { d: string; key: string }[] = [];
  dim.push({ d: TRUNK, key: "trunk" });
  dim.push({ d: FOOT, key: "foot-R" }, { d: mirror(FOOT), key: "foot-L" });
  for (const [s, d] of Object.entries(LIMB) as [Segment, string][]) {
    (lit(s, "R") ? on : dim).push({ d, key: `${s}-R` });
    (lit(s, "L") ? on : dim).push({ d: mirror(d), key: `${s}-L` });
  }
  const headOn = lit("head", "C");
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 60 100"
      aria-hidden="true"
      className={cn("shrink-0", className)}
    >
      <g
        opacity={0.35}
        stroke="currentColor"
        strokeWidth={6}
        strokeLinecap="round"
        fill="none"
      >
        {dim.map((p) => (
          <path key={p.key} d={p.d} />
        ))}
        {!headOn && (
          <circle cx="30" cy="11" r="7.5" fill="currentColor" stroke="none" />
        )}
      </g>
      <g stroke={TEAL} strokeWidth={8} strokeLinecap="round" fill="none">
        {on.map((p) => (
          <path key={p.key} d={p.d} />
        ))}
      </g>
      {headOn && <circle cx="30" cy="11" r="8.5" fill={TEAL} />}
    </svg>
  );
}
