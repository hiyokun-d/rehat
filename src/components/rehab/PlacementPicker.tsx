"use client";
// "Where is it strapped?" picker: side (left / right) + body segment. Shared by the Mobile tab
// (the phone is the sensor) and the IoT tab (pods), so both look and behave the same.
// Only bicep and forearm are validated by the team; the rest is selectable but not claimed.
import { Hand, MapPin } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { choiceChip } from "@/components/ui/choice";
import { showIsland } from "@/components/ui/islandBus";
import { cn } from "@/lib/cn";
import {
  normalizePlacement,
  type Placement,
  placementLabel,
  SEGMENTS,
  type Segment,
  type Side,
} from "@/lib/live/placement";

const LIMB_SEGMENTS: Segment[] = [
  "upper-arm",
  "forearm",
  "hand",
  "thigh",
  "shank",
  "foot",
];
const AXIAL_SEGMENTS: Segment[] = ["trunk", "head"];

/** Small labelled rule between the groups of chips. */
function Divider({ children }: { children?: React.ReactNode }) {
  if (!children) return <hr className="my-3 border-border" />;
  return (
    <div className="my-3 flex items-center gap-3 text-xs font-medium tracking-wide text-muted uppercase">
      <span className="h-px flex-1 bg-border" />
      {children}
      <span className="h-px flex-1 bg-border" />
    </div>
  );
}

export function PlacementPicker({
  value,
  onChange,
  device = "HP",
}: {
  value: Placement | null;
  onChange: (p: Placement) => void;
  /** What is being strapped on: "HP" (Mobile tab) or "Pod" (IoT tab). */
  device?: "HP" | "Pod";
}) {
  const side: Side = value?.side && value.side !== "C" ? value.side : "R";
  const axial = value ? SEGMENTS[value.segment].axial : false;
  const pick = (segment: Segment, s: Side = side) => {
    const next = normalizePlacement({ segment, side: s });
    onChange(next);
    // A small confirmation in the island: the R turns into a little body with this part lit.
    showIsland({
      tone: "info",
      title: placementLabel(next),
      sub: `${device} dipasang di sini`,
      body: next,
      ms: 1400,
    });
  };
  const segChip = (seg: Segment) => (
    <button
      key={seg}
      type="button"
      aria-pressed={value?.segment === seg}
      className={choiceChip(value?.segment === seg)}
      onClick={() => pick(seg)}
    >
      {SEGMENTS[seg].label}
    </button>
  );
  return (
    <Card title={`${device} ini dipasang di mana?`} icon={MapPin}>
      {/* Side only means something for arms and legs; Dada / Kepala sit below the plain divider
          and disable the side buttons. The body figure shows up in the island after a pick. */}
      <div className="grid grid-cols-2 gap-2">
        {(["L", "R"] as const).map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={!axial && side === s}
            disabled={axial}
            className={cn(
              choiceChip(!axial && side === s),
              "inline-flex items-center justify-center gap-2 disabled:cursor-not-allowed disabled:opacity-40",
            )}
            onClick={() =>
              pick(value && !axial ? value.segment : "upper-arm", s)
            }
          >
            <Hand
              size={20}
              aria-hidden
              className={s === "L" ? "-scale-x-100" : undefined}
            />
            {s === "L" ? "Kiri" : "Kanan"}
          </button>
        ))}
      </div>

      <Divider>Lengan &amp; kaki</Divider>
      <div className="grid grid-cols-2 gap-2">{LIMB_SEGMENTS.map(segChip)}</div>

      <Divider />
      <div className="grid grid-cols-2 gap-2">
        {AXIAL_SEGMENTS.map(segChip)}
      </div>

      <p className="mt-3 text-sm text-muted">
        Boleh pakai beberapa {device} sekaligus, satu {device} per posisi. Yang
        udah dites tim baru bicep dan forearm.
      </p>
    </Card>
  );
}
