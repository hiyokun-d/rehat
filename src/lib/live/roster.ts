// Who is in this patient's room and where each device is strapped, as the PHONE shows it.
// Built from Realtime presence (LivePeer), so it updates by itself when a device joins, leaves
// or changes placement. Pure: the same function feeds the card on /phone and the tests.
//
// Why this exists: several phones can sit on one patient. Without this list the only way to see
// that a spot (e.g. right bicep) was already taken was the therapist dashboard on a laptop.
//
// Presence data comes from other devices, so every field is checked before use.

import { isPlacement, type Placement, placementKey } from "./placement";
import type { LivePeer } from "./protocol";

export interface RosterDevice {
  deviceId: string;
  /** 1 = first device that opened the page, 2 = second ... the same on every device. */
  n: number;
  /** "HP 2" or "Laptop 3": short name used in the list and on taken chips. */
  name: string;
  /** Browser label, e.g. "Android · Chrome". */
  label: string;
  me: boolean;
  /** Desktop browser: no motion sensor, never has a placement. */
  laptop: boolean;
  placement: Placement | null;
  /** Another device announced the same placement. */
  clash: boolean;
  account?: string;
}

const sinceOf = (p: LivePeer) =>
  typeof p.since === "number" && Number.isFinite(p.since)
    ? p.since
    : Number.POSITIVE_INFINITY; // older builds send no time: they go last

/**
 * Every sensor device in the room (screens such as the dashboard are left out), in join order.
 * Order uses each device's own clock, so two phones with clocks far apart may swap places, but
 * every viewer sorts the same values and therefore sees the same numbers.
 */
export function buildRoster(me: LivePeer, peers: LivePeer[]): RosterDevice[] {
  const all = [me, ...peers.filter((p) => p?.deviceId !== me.deviceId)]
    .filter((p) => p && typeof p.deviceId === "string" && p.role === "phone")
    .sort(
      (a, b) => sinceOf(a) - sinceOf(b) || a.deviceId.localeCompare(b.deviceId),
    );
  const worn = (p: LivePeer) =>
    p.sensor !== false && isPlacement(p.placement) ? p.placement : null;
  const count = new Map<string, number>();
  for (const p of all) {
    const pl = worn(p);
    if (pl) count.set(placementKey(pl), (count.get(placementKey(pl)) ?? 0) + 1);
  }
  return all.map((p, i) => {
    const placement = worn(p);
    const laptop = p.sensor === false;
    return {
      deviceId: p.deviceId,
      n: i + 1,
      name: `${laptop ? "Laptop" : "HP"} ${i + 1}`,
      label: typeof p.label === "string" ? p.label.slice(0, 60) : "",
      me: p.deviceId === me.deviceId,
      laptop,
      placement,
      clash: !!placement && (count.get(placementKey(placement)) ?? 0) > 1,
      account: typeof p.account === "string" ? p.account : undefined,
    };
  });
}

/** Spots already used by OTHER devices: placementKey -> that device's name ("HP 2"). */
export function takenPlacements(
  roster: RosterDevice[],
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const d of roster)
    if (!d.me && d.placement) out[placementKey(d.placement)] ??= d.name;
  return out;
}
