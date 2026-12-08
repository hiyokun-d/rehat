"use client";
// "Device di pasien ini": every device in this patient's live room and where it is strapped,
// updating in real time (Realtime presence). So nobody has to walk to the laptop dashboard to
// see whether a spot is already taken. A laptop shows up as "Laptop" with no placement.
import { Laptop, Radio } from "lucide-react";
import { BodyGlyph } from "@/components/rehab/BodyGlyph";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import type { LiveState } from "@/hooks/useLiveChannel";
import { cn } from "@/lib/cn";
import { placementLabel } from "@/lib/live/placement";
import type { RosterDevice } from "@/lib/live/roster";

export function DeviceRoster({
  roster,
  state,
}: {
  roster: RosterDevice[];
  state: LiveState;
}) {
  const mine = roster.find((d) => d.me);
  const sameSpot = mine?.clash
    ? roster.filter(
        (d) =>
          !d.me &&
          d.placement?.segment === mine.placement?.segment &&
          d.placement?.side === mine.placement?.side,
      )
    : [];
  return (
    <Card
      title="Device di pasien ini"
      icon={Radio}
      actions={
        <Badge tone={state === "open" ? "success" : "neutral"}>
          {state === "open" ? "Live" : "Nyambung…"}
        </Badge>
      }
    >
      {state !== "open" ? (
        <p className="text-base text-muted">
          Belum nyambung, jadi device lain belum kelihatan.
        </p>
      ) : (
        <ul className="space-y-2">
          {roster.map((d) => (
            <li
              key={d.deviceId}
              className={cn(
                "flex items-center gap-3 rounded-(--radius-control) border-2 p-2.5",
                d.clash
                  ? "border-danger/60 bg-danger-soft"
                  : d.me
                    ? "border-primary/50 bg-primary-soft"
                    : "border-border bg-surface",
              )}
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-2 text-base font-bold">
                {d.n}
              </span>
              {d.laptop ? (
                <Laptop size={28} aria-hidden className="shrink-0 text-muted" />
              ) : (
                <BodyGlyph value={d.placement} size={36} />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 text-base font-semibold">
                  {d.laptop
                    ? "Nggak ada sensor"
                    : d.placement
                      ? placementLabel(d.placement)
                      : "Belum pilih posisi"}
                  {d.clash && <Badge tone="danger">Dobel</Badge>}
                </div>
                <div className="truncate text-sm text-muted">
                  {d.name}
                  {d.me ? " (device ini)" : ""}
                  {d.label ? ` · ${d.label}` : ""}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      {state === "open" && roster.length < 2 && (
        <p className="mt-2 text-sm text-muted">Belum ada device lain.</p>
      )}
      {sameSpot.length > 0 && (
        <div className="mt-3">
          <Alert tone="warning" title="Posisi ini udah dipakai">
            {sameSpot.map((d) => d.name).join(", ")} juga di sini. Pindahin
            salah satu ke posisi lain ya.
          </Alert>
        </div>
      )}
    </Card>
  );
}

/** Shown instead of the placement picker on a laptop / desktop browser. */
export function LaptopNotice() {
  return (
    <Alert tone="warning" title="Laptop nggak punya sensor gerak" icon={Laptop}>
      Device ini ditandai Laptop: nggak bisa pilih posisi dan nggak dihitung
      sebagai sensor. Buat latihan beneran, buka di HP.
    </Alert>
  );
}
