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
  placementKey,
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
  taken,
}: {
  value: Placement | null;
  onChange: (p: Placement) => void;
  /** What is being strapped on: "HP" (Mobile tab) or "Pod" (IoT tab). */
  device?: "HP" | "Pod";
  /** Spots another device already uses: placementKey -> its name ("HP 2"). Cannot be picked. */
  taken?: Record<string, string>;
}) {
  const side: Side = value?.side && value.side !== "C" ? value.side : "R";
  const axial = value ? SEGMENTS[value.segment].axial : false;
  const takenBy = (segment: Segment, s: Side = side) =>
    taken?.[placementKey(normalizePlacement({ segment, side: s }))];
  const pick = (segment: Segment, s: Side = side) => {
    const next = normalizePlacement({ segment, side: s });
    const by = takenBy(segment, s);
    if (by) {
      // One spot = one device. Say who is there instead of silently doing nothing.
      showIsland({
        tone: "warning",
        title: `Udah ada ${by} di sini`,
        sub: `${placementLabel(next)}: pilih posisi lain`,
        body: next,
        ms: 2200,
      });
      return;
    }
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
  const segChip = (seg: Segment) => {
    const active = value?.segment === seg;
    // Our own spot stays normal even if someone else is on it; the device list flags that.
    const by = active ? undefined : takenBy(seg);
    return (
      <button
        key={seg}
        type="button"
        aria-pressed={active}
        aria-disabled={!!by}
        className={cn(
          choiceChip(active),
          "inline-flex items-center justify-center gap-2",
          by && "border-dashed opacity-60",
        )}
        onClick={() => pick(seg)}
      >
        {SEGMENTS[seg].label}
        {by && (
          <span className="rounded-full bg-surface-2 px-2 py-0.5 text-xs font-semibold text-text">
            {by}
          </span>
        )}
      </button>
    );
  };
  return (
    <Card title={`${device} ini dipasang di mana?`} icon={MapPin}>
      {/* Side only means something for arms and legs; Dada / Kepala sit below the plain divider
          and disable the side buttons. The body figure shows up in the island after a pick. */}
      <div className="grid grid-cols-2 gap-2">
        {(["L", "R"] as const).map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={!!value && !axial && side === s}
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
    </Card>
  );
}
